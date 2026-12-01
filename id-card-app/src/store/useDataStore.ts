import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { StudentRecord } from '@/services/cardRenderer';
import {
  createIndexedDBStorage,
  savePhotoBlob,
  loadPhotoBlobs,
  deletePhotoBlob,
} from '@/services/idbStorage';
import { createUniqueId } from './useDesignStore';

export type StatusFilter = 'all' | 'valid' | 'failed' | 'pending' | 'unprinted' | 'printed';

export interface Batch {
  id: string;
  name: string;
  templateId?: string;
  templateName?: string;
  createdAt: string;
  photoDirectory: string | null;
  columns: string[];
  rows: StudentRecord[];
}

// Separate large base64/dataURL photos into the dedicated IndexedDB `photos` store
// while keeping lightweight key references (`photoKey`) inside the serialized batch JSON.
function dehydrateRowsForStorage(rows: StudentRecord[]): StudentRecord[] {
  return rows.map((row) => {
    if (row.photoSrc && row.photoSrc.startsWith('data:')) {
      const photoKey = row.photoKey || `photo_${row.id}`;
      void savePhotoBlob(photoKey, row.photoSrc);
      return {
        ...row,
        photoKey,
        photoSrc: `__idb__:${photoKey}`,
      };
    }
    return row;
  });
}

async function hydrateBatchPhotos(batch: Batch): Promise<StudentRecord[]> {
  const keysToLoad: string[] = [];
  for (const row of batch.rows) {
    if (typeof row.photoSrc === 'string' && row.photoSrc.startsWith('__idb__:')) {
      keysToLoad.push(row.photoSrc.slice('__idb__:'.length));
    } else if (!row.photoSrc && row.photoKey) {
      keysToLoad.push(row.photoKey);
    }
  }
  if (keysToLoad.length === 0) return batch.rows;

  const loaded = await loadPhotoBlobs(keysToLoad);
  return batch.rows.map((row) => {
    const key =
      typeof row.photoSrc === 'string' && row.photoSrc.startsWith('__idb__:')
        ? row.photoSrc.slice('__idb__:'.length)
        : row.photoKey;
    if (key && loaded.has(key)) {
      return { ...row, photoSrc: loaded.get(key)! };
    }
    return row;
  });
}

interface DataState {
  batches: Batch[];
  activeBatchId: string | null;
  columns: string[];
  rows: StudentRecord[];
  photoDirectory: string | null;
  activeRowIndex: number;
  searchQuery: string;
  statusFilter: StatusFilter;

  // Batch actions
  createBatch: (name: string, columns: string[], rows: StudentRecord[], templateId?: string, templateName?: string) => Batch;
  selectBatch: (id: string) => void;
  deleteBatch: (id: string) => void;
  renameBatch: (id: string, name: string) => void;
  assignTemplateToBatch: (batchId: string, templateId: string, templateName: string) => void;

  // Row actions
  setColumns: (columns: string[]) => void;
  setRows: (rows: StudentRecord[]) => void;
  addRow: (row: StudentRecord) => void;
  updateRow: (id: string, updates: Partial<StudentRecord>) => void;
  deleteRow: (id: string) => void;
  deleteRows: (ids: string[]) => void;
  markRecordsPrinted: (ids: string[]) => void;
  resetRecordsPrintStatus: (ids: string[]) => void;
  splitActiveBatchByColumn: (columnName: string) => number;
  setPhotoDirectory: (dir: string | null) => void;
  setActiveRowIndex: (index: number) => void;
  setSearchQuery: (query: string) => void;
  setStatusFilter: (filter: StatusFilter) => void;

  // Single card adjustments
  updatePhotoAdjustments: (rowId: string, adjustments: { zoom: number; offsetX: number; offsetY: number }) => void;
  replacePhoto: (rowId: string, photoSrc: string) => void;
}

export const useDataStore = create<DataState>()(
  persist(
    (set, get) => ({
      batches: [],
      activeBatchId: null,
      columns: [],
      rows: [],
      photoDirectory: null,
      activeRowIndex: 0,
      searchQuery: '',
      statusFilter: 'all',

      createBatch: (name, columns, rows, templateId, templateName) => {
        const id = createUniqueId('batch');
        const newBatch: Batch = {
          id,
          name: name.trim() || `Batch ${get().batches.length + 1}`,
          templateId,
          templateName,
          createdAt: new Date().toISOString(),
          photoDirectory: null,
          columns,
          rows,
        };

        set((state) => ({
          batches: [...state.batches, newBatch],
          activeBatchId: id,
          columns,
          rows,
          photoDirectory: null,
          activeRowIndex: 0,
        }));

        return newBatch;
      },

      selectBatch: (id) => {
        const batch = get().batches.find((b) => b.id === id);
        if (batch) {
          set({
            activeBatchId: id,
            columns: batch.columns,
            rows: batch.rows,
            photoDirectory: batch.photoDirectory,
            activeRowIndex: 0,
          });
          void hydrateBatchPhotos(batch).then((hydratedRows) => {
            if (get().activeBatchId === id && hydratedRows !== batch.rows) {
              set((state) => ({
                rows: hydratedRows,
                batches: state.batches.map((b) => (b.id === id ? { ...b, rows: hydratedRows } : b)),
              }));
            }
          });
        }
      },

      deleteBatch: (id) => {
        const batchToDelete = get().batches.find((b) => b.id === id);
        if (batchToDelete) {
          for (const r of batchToDelete.rows) {
            if (r.photoKey) void deletePhotoBlob(r.photoKey);
          }
        }
        set((state) => {
          const remaining = state.batches.filter((b) => b.id !== id);
          const nextActive = remaining.length > 0 ? remaining[0] : null;
          return {
            batches: remaining,
            activeBatchId: nextActive ? nextActive.id : null,
            columns: nextActive ? nextActive.columns : [],
            rows: nextActive ? nextActive.rows : [],
            photoDirectory: nextActive ? nextActive.photoDirectory : null,
            activeRowIndex: 0,
          };
        });
      },

      renameBatch: (id, name) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        set((state) => ({
          batches: state.batches.map((b) => (b.id === id ? { ...b, name: trimmed } : b)),
        }));
      },

      assignTemplateToBatch: (batchId, templateId, templateName) => {
        set((state) => ({
          batches: state.batches.map((b) =>
            b.id === batchId ? { ...b, templateId, templateName } : b
          ),
        }));
      },

      setColumns: (columns) => {
        set({ columns });
        const activeId = get().activeBatchId;
        if (activeId) {
          set((state) => ({
            batches: state.batches.map((b) => (b.id === activeId ? { ...b, columns } : b)),
          }));
        }
      },

      setRows: (rows) => {
        set({ rows, activeRowIndex: 0 });
        const activeId = get().activeBatchId;
        if (activeId) {
          set((state) => ({
            batches: state.batches.map((b) => (b.id === activeId ? { ...b, rows } : b)),
          }));
        }
      },

      addRow: (row) =>
        set((state) => {
          const newRows = [...state.rows, row];
          const activeId = state.activeBatchId;
          return {
            rows: newRows,
            batches: activeId
              ? state.batches.map((b) => (b.id === activeId ? { ...b, rows: newRows } : b))
              : state.batches,
          };
        }),

      updateRow: (id, updates) =>
        set((state) => {
          const newRows = state.rows.map((r) => (r.id === id ? { ...r, ...updates } : r));
          const activeId = state.activeBatchId;
          return {
            rows: newRows,
            batches: activeId
              ? state.batches.map((b) => (b.id === activeId ? { ...b, rows: newRows } : b))
              : state.batches,
          };
        }),

      deleteRow: (id) => {
        const target = get().rows.find((r) => r.id === id);
        if (target?.photoKey) void deletePhotoBlob(target.photoKey);
        set((state) => {
          const newRows = state.rows.filter((r) => r.id !== id);
          const newIndex = Math.max(0, Math.min(state.activeRowIndex, newRows.length - 1));
          const activeId = state.activeBatchId;
          return {
            rows: newRows,
            activeRowIndex: newIndex,
            batches: activeId
              ? state.batches.map((b) => (b.id === activeId ? { ...b, rows: newRows } : b))
              : state.batches,
          };
        });
      },

      deleteRows: (ids) => {
        const idSet = new Set(ids);
        if (idSet.size === 0) return;
        for (const r of get().rows) {
          if (idSet.has(r.id) && r.photoKey) {
            void deletePhotoBlob(r.photoKey);
          }
        }
        set((state) => {
          const newRows = state.rows.filter((r) => !idSet.has(r.id));
          const newIndex = Math.max(0, Math.min(state.activeRowIndex, newRows.length - 1));
          const activeId = state.activeBatchId;
          return {
            rows: newRows,
            activeRowIndex: newIndex,
            batches: activeId
              ? state.batches.map((b) => (b.id === activeId ? { ...b, rows: newRows } : b))
              : state.batches,
          };
        });
      },

      markRecordsPrinted: (ids) => {
        const idSet = new Set(ids);
        if (idSet.size === 0) return;
        const now = new Date().toISOString();
        set((state) => {
          const newRows = state.rows.map((r) =>
            idSet.has(r.id)
              ? { ...r, printCount: (r.printCount || 0) + 1, lastPrintedAt: now }
              : r
          );
          const activeId = state.activeBatchId;
          return {
            rows: newRows,
            batches: activeId
              ? state.batches.map((b) => (b.id === activeId ? { ...b, rows: newRows } : b))
              : state.batches,
          };
        });
      },

      resetRecordsPrintStatus: (ids) => {
        const idSet = new Set(ids);
        if (idSet.size === 0) return;
        set((state) => {
          const newRows = state.rows.map((r) =>
            idSet.has(r.id) ? { ...r, printCount: 0, lastPrintedAt: undefined } : r
          );
          const activeId = state.activeBatchId;
          return {
            rows: newRows,
            batches: activeId
              ? state.batches.map((b) => (b.id === activeId ? { ...b, rows: newRows } : b))
              : state.batches,
          };
        });
      },

      splitActiveBatchByColumn: (columnName) => {
        const state = get();
        const activeBatch = state.batches.find((b) => b.id === state.activeBatchId);
        if (!activeBatch || state.rows.length === 0) return 0;

        const groups = new Map<string, StudentRecord[]>();
        for (const r of state.rows) {
          const rawVal = r[columnName];
          const groupKey = rawVal != null && String(rawVal).trim() !== '' ? String(rawVal).trim() : 'Unassigned';
          if (!groups.has(groupKey)) groups.set(groupKey, []);
          const { photoKey: _oldKey, ...rest } = r;
          groups.get(groupKey)!.push({
            ...rest,
            id: createUniqueId('row'),
          });
        }

        if (groups.size <= 1) return 0;
        const createdBatches: Batch[] = [];
        for (const [label, groupRows] of groups.entries()) {
          createdBatches.push({
            id: createUniqueId('batch'),
            name: `${activeBatch.name} — ${label}`,
            templateId: activeBatch.templateId,
            templateName: activeBatch.templateName,
            createdAt: new Date().toISOString(),
            photoDirectory: activeBatch.photoDirectory,
            columns: [...activeBatch.columns],
            rows: groupRows,
          });
        }

        const first = createdBatches[0];
        set({
          batches: [...createdBatches, ...state.batches],
          activeBatchId: first.id,
          columns: first.columns,
          rows: first.rows,
          activeRowIndex: 0,
          photoDirectory: first.photoDirectory,
        });
        return createdBatches.length;
      },

      setPhotoDirectory: (dir) => {
        set({ photoDirectory: dir });
        const activeId = get().activeBatchId;
        if (activeId) {
          set((state) => ({
            batches: state.batches.map((b) => (b.id === activeId ? { ...b, photoDirectory: dir } : b)),
          }));
        }
      },

      setActiveRowIndex: (index) => set({ activeRowIndex: Math.max(0, index) }),
      setSearchQuery: (query) => set({ searchQuery: query }),
      setStatusFilter: (filter) => set({ statusFilter: filter }),

      updatePhotoAdjustments: (rowId, adjustments) => {
        set((state) => {
          const newRows = state.rows.map((r) =>
            r.id === rowId
              ? {
                  ...r,
                  photoAdjustments: {
                    ...(r.photoAdjustments || { zoom: 1, offsetX: 0, offsetY: 0 }),
                    ...adjustments,
                  },
                }
              : r
          );
          const activeId = state.activeBatchId;
          return {
            rows: newRows,
            batches: activeId
              ? state.batches.map((b) => (b.id === activeId ? { ...b, rows: newRows } : b))
              : state.batches,
          };
        });
      },

      replacePhoto: (rowId, photoSrc) => {
        set((state) => {
          const newRows = state.rows.map((r) =>
            r.id === rowId
              ? {
                  ...r,
                  photoSrc,
                  status: 'valid' as const,
                  failureReason: undefined,
                }
              : r
          );
          const activeId = state.activeBatchId;
          return {
            rows: newRows,
            batches: activeId
              ? state.batches.map((b) => (b.id === activeId ? { ...b, rows: newRows } : b))
              : state.batches,
          };
        });
      },
    }),
    {
      name: 'whizpoint-data-storage',
      storage: createJSONStorage(() => createIndexedDBStorage('data-storage')),
      partialize: (state) => ({
        batches: state.batches.map((b) => ({
          ...b,
          rows: dehydrateRowsForStorage(b.rows || []),
        })),
        activeBatchId: state.activeBatchId,
        ...(state.activeBatchId
          ? {}
          : {
              columns: state.columns,
              rows: dehydrateRowsForStorage(state.rows),
              photoDirectory: state.photoDirectory,
            }),
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const activeBatch =
          state.batches.find((b) => b.id === state.activeBatchId) || state.batches[0];
        if (activeBatch) {
          state.activeBatchId = activeBatch.id;
          state.columns = activeBatch.columns || [];
          state.rows = activeBatch.rows || [];
          state.photoDirectory = activeBatch.photoDirectory ?? null;

          // Hydrate stored photo blobs asynchronously into active state
          void hydrateBatchPhotos(activeBatch).then((hydratedRows) => {
            useDataStore.setState((curr) => ({
              rows: curr.activeBatchId === activeBatch.id ? hydratedRows : curr.rows,
              batches: curr.batches.map((b) =>
                b.id === activeBatch.id ? { ...b, rows: hydratedRows } : b
              ),
            }));
          });
        }
      },
    }
  )
);
