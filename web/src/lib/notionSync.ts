import { Meeting } from './types';
import { getMeetingSquadLabel, getMeetingWindow } from './calendarUtils';

const NOTION_API_BASE = 'https://api.notion.com/v1';
const NOTION_VERSION = '2022-06-28';

interface NotionPropertySchema {
  type: string;
}

interface NotionDatabaseResponse {
  properties?: Record<string, NotionPropertySchema>;
}

function getNotionConfig(): { apiKey: string; databaseId: string } | null {
  const apiKey = process.env.NOTION_API_KEY?.trim() || '';
  const databaseId = process.env.NOTION_MEETINGS_DATABASE_ID?.trim() || '';
  if (!apiKey || !databaseId) return null;
  return { apiKey, databaseId };
}

export function isNotionSyncConfigured(): boolean {
  return Boolean(getNotionConfig());
}

function buildNotionHeaders(apiKey: string): Record<string, string> {
  return {
    Authorization: `Bearer ${apiKey}`,
    'Notion-Version': NOTION_VERSION,
    'Content-Type': 'application/json',
  };
}

async function resolveDatabaseProperties(
  apiKey: string,
  databaseId: string
): Promise<{
  titleProp: string;
  dateProp?: string;
  urlProp?: string;
  statusProp?: string;
  statusPropType?: 'status' | 'select';
  squadsProp?: string;
  squadsPropType?: 'rich_text' | 'multi_select';
  agendaProp?: string;
} | null> {
  const res = await fetch(`${NOTION_API_BASE}/databases/${encodeURIComponent(databaseId)}`, {
    headers: buildNotionHeaders(apiKey),
  });
  if (!res.ok) return null;
  const db = (await res.json().catch(() => null)) as NotionDatabaseResponse | null;
  const props = db?.properties;
  if (!props) return null;

  let titleProp = 'Name';
  let dateProp: string | undefined;
  let urlProp: string | undefined;
  let statusProp: string | undefined;
  let statusPropType: 'status' | 'select' | undefined;
  let squadsProp: string | undefined;
  let squadsPropType: 'rich_text' | 'multi_select' | undefined;
  let agendaProp: string | undefined;

  for (const [name, schema] of Object.entries(props)) {
    const lower = name.toLowerCase();
    if (schema.type === 'title') {
      titleProp = name;
    } else if (!dateProp && schema.type === 'date') {
      dateProp = name;
    } else if (!urlProp && schema.type === 'url') {
      urlProp = name;
    } else if (!statusProp && (schema.type === 'status' || schema.type === 'select') && lower.includes('status')) {
      statusProp = name;
      statusPropType = schema.type as 'status' | 'select';
    } else if (!squadsProp && (schema.type === 'multi_select' || schema.type === 'rich_text') && lower.includes('squad')) {
      squadsProp = name;
      squadsPropType = schema.type as 'multi_select' | 'rich_text';
    } else if (!agendaProp && schema.type === 'rich_text' && (lower.includes('agenda') || lower.includes('notes') || lower.includes('desc'))) {
      agendaProp = name;
    }
  }

  return {
    titleProp,
    dateProp,
    urlProp,
    statusProp,
    statusPropType,
    squadsProp,
    squadsPropType,
    agendaProp,
  };
}

function buildNotionPropertiesPayload(
  meeting: Meeting,
  schema: NonNullable<Awaited<ReturnType<typeof resolveDatabaseProperties>>>
): Record<string, unknown> {
  const { startMs, endMs } = getMeetingWindow(meeting);
  const properties: Record<string, unknown> = {
    [schema.titleProp]: {
      title: [{ text: { content: `[SIEP] ${meeting.title}` } }],
    },
  };

  if (schema.dateProp) {
    properties[schema.dateProp] = {
      date: {
        start: new Date(startMs).toISOString(),
        end: new Date(endMs).toISOString(),
      },
    };
  }

  if (schema.urlProp && meeting.meetUrl) {
    properties[schema.urlProp] = {
      url: meeting.meetUrl,
    };
  }

  if (schema.statusProp && schema.statusPropType) {
    const label =
      meeting.status === 'live'
        ? 'Live'
        : meeting.status === 'completed'
        ? 'Completed'
        : meeting.status === 'cancelled'
        ? 'Cancelled'
        : 'Scheduled';
    properties[schema.statusProp] =
      schema.statusPropType === 'status'
        ? { status: { name: label } }
        : { select: { name: label } };
  }

  if (schema.squadsProp && schema.squadsPropType) {
    if (schema.squadsPropType === 'multi_select') {
      const names = meeting.isAllTeam
        ? ['All Squads']
        : meeting.squadIds.map((sq) => sq.toUpperCase());
      properties[schema.squadsProp] = {
        multi_select: names.map((name) => ({ name })),
      };
    } else {
      properties[schema.squadsProp] = {
        rich_text: [{ text: { content: getMeetingSquadLabel(meeting) } }],
      };
    }
  }

  if (schema.agendaProp) {
    properties[schema.agendaProp] = {
      rich_text: [{ text: { content: meeting.agenda || '' } }],
    };
  }

  return properties;
}

/**
 * Optionally mirrors a meeting into a free Notion Database (which natively appears in Notion Calendar).
 * Never throws; returns the Notion page ID if created/updated.
 */
export async function syncMeetingToNotion(meeting: Meeting): Promise<string | undefined> {
  const cfg = getNotionConfig();
  if (!cfg) return meeting.notionPageId;

  try {
    const schema = await resolveDatabaseProperties(cfg.apiKey, cfg.databaseId);
    if (!schema) return meeting.notionPageId;

    const properties = buildNotionPropertiesPayload(meeting, schema);

    if (meeting.notionPageId) {
      const patchRes = await fetch(
        `${NOTION_API_BASE}/pages/${encodeURIComponent(meeting.notionPageId)}`,
        {
          method: 'PATCH',
          headers: buildNotionHeaders(cfg.apiKey),
          body: JSON.stringify({
            properties,
            archived: meeting.status === 'cancelled',
          }),
        }
      );
      if (patchRes.ok) return meeting.notionPageId;
    }

    const createRes = await fetch(`${NOTION_API_BASE}/pages`, {
      method: 'POST',
      headers: buildNotionHeaders(cfg.apiKey),
      body: JSON.stringify({
        parent: { database_id: cfg.databaseId },
        properties,
        children: [
          {
            object: 'block',
            type: 'paragraph',
            paragraph: {
              rich_text: [
                {
                  type: 'text',
                  text: {
                    content: `Google Meet: ${meeting.meetUrl}`,
                    link: meeting.meetUrl ? { url: meeting.meetUrl } : null,
                  },
                },
              ],
            },
          },
          ...(meeting.agenda
            ? [
                {
                  object: 'block',
                  type: 'paragraph',
                  paragraph: {
                    rich_text: [{ type: 'text', text: { content: `Agenda: ${meeting.agenda}` } }],
                  },
                },
              ]
            : []),
        ],
      }),
    });

    const created = (await createRes.json().catch(() => null)) as { id?: string } | null;
    return created?.id || meeting.notionPageId;
  } catch (err) {
    console.warn('Notion database sync skipped:', err);
    return meeting.notionPageId;
  }
}

export async function archiveNotionMeetingPage(notionPageId?: string): Promise<void> {
  const cfg = getNotionConfig();
  if (!cfg || !notionPageId) return;
  try {
    await fetch(`${NOTION_API_BASE}/pages/${encodeURIComponent(notionPageId)}`, {
      method: 'PATCH',
      headers: buildNotionHeaders(cfg.apiKey),
      body: JSON.stringify({ archived: true }),
    });
  } catch {
    // Non-blocking cleanup
  }
}
