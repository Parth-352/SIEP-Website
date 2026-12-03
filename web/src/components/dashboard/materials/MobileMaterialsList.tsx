"use client";

import React from 'react';
import { TEAMS } from '@/lib/teams';
import { ResearchMaterial } from '@/lib/types';
import { CATEGORY_CONFIG, formatFileSize, getFileExtensionBadge } from './materialsConstants';

interface MobileMaterialsListProps {
  pageMaterials: ResearchMaterial[];
  setSelectedTag: (tag: string) => void;
  isCore: boolean;
  isLead: boolean;
  userEmail?: string | null;
  handleDeleteMaterial: (id: string) => void;
}

export default function MobileMaterialsList({
  pageMaterials,
  setSelectedTag,
  isCore,
  isLead,
  userEmail,
  handleDeleteMaterial,
}: MobileMaterialsListProps) {
  return (
    <div className="md:hidden divide-y divide-slate-100 font-sans">
      {pageMaterials.map((mat) => {
        const catCfg = CATEGORY_CONFIG[mat.category] || CATEGORY_CONFIG.other;
        const extBadge = getFileExtensionBadge(mat.fileName);
        const squadInfo = TEAMS[mat.teamId];
        const canDelete = isCore || isLead || (userEmail && mat.authorEmail === userEmail);

        return (
          <div key={mat.id} className="p-4 space-y-2.5">
            <div className="flex items-start gap-2 min-w-0">
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border shrink-0 mt-0.5 ${extBadge.color}`}>
                {extBadge.label}
              </span>
              <a
                href={mat.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-bold text-slate-900 hover:text-orange-600 transition-colors line-clamp-2"
              >
                {mat.title}
              </a>
            </div>

            {mat.description && (
              <p className="text-xs text-slate-500 line-clamp-2">{mat.description}</p>
            )}

            <div className="flex items-center flex-wrap gap-1.5">
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${catCfg.badge}`}>
                {catCfg.icon}
                <span>{catCfg.label}</span>
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-700 border border-slate-200">
                {squadInfo?.code || mat.teamId}
              </span>
              {(mat.tags || []).slice(0, 3).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedTag(tag)}
                  className="px-2 py-0.5 rounded bg-orange-50 text-orange-700 border border-orange-200/70 text-[10px] font-semibold cursor-pointer"
                >
                  #{tag}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
              <span className="truncate">
                {mat.authorName} &bull; {formatFileSize(mat.fileSize)}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={mat.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-[#0e131f] text-white text-[11px] font-semibold"
                >
                  Open
                </a>
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => handleDeleteMaterial(mat.id)}
                    className="px-2 py-1 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 text-[11px] font-semibold cursor-pointer"
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
