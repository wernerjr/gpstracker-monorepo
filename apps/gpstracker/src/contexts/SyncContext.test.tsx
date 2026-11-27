import { renderHook, act } from '@testing-library/react';
import { vi } from 'vitest';
import { SyncProvider, useSync } from './SyncContext';
import { db } from '../services/localDatabase';
import { syncLocations } from '../services/syncService';
import React from 'react';
import { SyncResult } from '../types/common';

// Mocks
vi.mock('../services/localDatabase', () => ({
  db: {
    getAllUnsynced: vi.fn()
  }
}));

vi.mock('../services/syncService', () => ({
  syncLocations: vi.fn()
}));

describe('SyncContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <SyncProvider>{children}</SyncProvider>
  );

  it('deve fornecer o estado inicial correto', async () => {
    const { result } = renderHook(() => useSync(), { wrapper });

    expect(result.current.unsyncedCount).toBe(0);
    expect(result.current.isSyncing).toBe(false);
    expect(typeof result.current.updateUnsyncedCount).toBe('function');
    expect(typeof result.current.syncData).toBe('function');
    expect(typeof result.current.getUnsyncedRecords).toBe('function');
  });

  it('deve atualizar unsyncedCount corretamente', async () => {
    const mockRecords = [{ id: 1 }, { id: 2 }];
    (db.getAllUnsynced as ReturnType<typeof vi.fn>).mockResolvedValue(mockRecords);

    const { result } = renderHook(() => useSync(), { wrapper });

    await act(async () => {
      await result.current.updateUnsyncedCount();
    });

    expect(result.current.unsyncedCount).toBe(2);
  });

  it('deve sincronizar dados corretamente', async () => {
    const mockSyncResult = { success: true, syncedCount: 5 };
    (syncLocations as ReturnType<typeof vi.fn>).mockResolvedValue(mockSyncResult);

    const { result } = renderHook(() => useSync(), { wrapper });

    let syncResult;
    await act(async () => {
      syncResult = await result.current.syncData();
    });

    expect(syncResult).toEqual(mockSyncResult);
    expect(result.current.isSyncing).toBe(false);
  });

  it('não deve permitir sincronização simultânea', async () => {
    const mockSyncResult: SyncResult = { success: true, syncedCount: 5 };
    (syncLocations as ReturnType<typeof vi.fn>).mockImplementation(() => 
      new Promise(resolve => setTimeout(() => resolve(mockSyncResult), 100))
    );

    const { result } = renderHook(() => useSync(), { wrapper });

    // Inicia primeira sincronização
    let firstSyncPromise: Promise<SyncResult>;
    await act(async () => {
      firstSyncPromise = result.current.syncData();
    });

    // Tenta segunda sincronização imediatamente
    const secondSyncResult = await act(async () => {
      return await result.current.syncData();
    }) as SyncResult;

    expect(secondSyncResult).toEqual({
      success: false,
      syncedCount: 0,
      error: 'Sincronização em andamento'
    });

    // Aguarda primeira sincronização terminar
    await act(async () => {
      await firstSyncPromise;
    });
  });

  it('deve obter registros não sincronizados corretamente', async () => {
    const mockRecords = [{ id: 1 }, { id: 2 }];
    (db.getAllUnsynced as ReturnType<typeof vi.fn>).mockResolvedValue(mockRecords);

    const { result } = renderHook(() => useSync(), { wrapper });

    let records;
    await act(async () => {
      records = await result.current.getUnsyncedRecords();
    });

    expect(records).toEqual(mockRecords);
  });

  it('deve lançar erro quando useSync é usado fora do Provider', () => {
    // Silencia os erros do console durante o teste
    const consoleSpy = vi.spyOn(console, 'error');
    consoleSpy.mockImplementation(() => {});

    try {
      renderHook(() => useSync());
      expect(false).toBe(true);
    } catch (error: unknown) {
      if (error instanceof Error) {
        expect(error).toBeInstanceOf(Error);
        expect(error.message).toBe('useSync must be used within a SyncProvider');
      } else {
        expect(false).toBe(true);
      }
    }

    consoleSpy.mockRestore();
  });
});
