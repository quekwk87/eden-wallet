
import { Transaction, Ledger, WorkspaceSettings, SystemAccountType } from './types';
import { supabase, isSupabaseConfigured } from './supabase';

const LOCAL_STORAGE_KEY = 'eden_wallet_data';
const LOCAL_SETTINGS_KEY = 'eden_wallet_settings';
const SHARED_USER_ID = '00000000-0000-0000-0000-000000000000';
const SAVE_TIMEOUT_MS = 20000;

export const dataStorage = {
  /**
   * Transactions Logic
   */
  async getTransactions(ledger: Ledger): Promise<Transaction[]> {
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('transactions')
          .select('*')
          .eq('user_id', SHARED_USER_ID)
          .eq('ledger', ledger)
          .order('date', { ascending: false });
        
        if (!error && data) {
          localStorage.setItem(`${LOCAL_STORAGE_KEY}_${ledger}`, JSON.stringify(data));
          return data;
        }
      } catch (e) {
        console.error("Cloud Transaction Fetch Failed:", e);
      }
    }
    
    return JSON.parse(localStorage.getItem(`${LOCAL_STORAGE_KEY}_${ledger}`) || '[]');
  },

  /**
   * Saves a transaction. The caller supplies the `id` (generated once per entry on
   * the client), and we upsert on it. That makes the call idempotent: if a slow
   * network makes the user retry, or a request that "failed" actually reached the
   * server, the same id is written again instead of creating a duplicate row.
   * Throws if the cloud save fails, so the UI can tell the user to retry.
   */
  async saveTransaction(t: Transaction, ledger: Ledger): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), SAVE_TIMEOUT_MS);
      try {
        const { error } = await supabase
          .from('transactions')
          .upsert([{ ...t, user_id: SHARED_USER_ID, ledger }], { onConflict: 'id' })
          .abortSignal(controller.signal);
        if (error) throw new Error(error.message);
      } catch (e: any) {
        if (controller.signal.aborted) throw new Error('Request timed out');
        throw e;
      } finally {
        clearTimeout(timeout);
      }
    }

    const key = `${LOCAL_STORAGE_KEY}_${ledger}`;
    const current: Transaction[] = JSON.parse(localStorage.getItem(key) || '[]');
    const withoutThis = current.filter(x => x.id !== t.id);
    localStorage.setItem(key, JSON.stringify([t, ...withoutThis]));
  },

  async deleteTransaction(id: string, ledger: Ledger): Promise<boolean> {
    if (isSupabaseConfigured && supabase) {
      await supabase.from('transactions').delete().eq('id', id);
    }

    const current = JSON.parse(localStorage.getItem(`${LOCAL_STORAGE_KEY}_${ledger}`) || '[]');
    const filtered = current.filter((t: any) => t.id !== id);
    localStorage.setItem(`${LOCAL_STORAGE_KEY}_${ledger}`, JSON.stringify(filtered));
    return true;
  },

  /**
   * Settings & Categories Logic
   */
  async getSettings(ledger: Ledger): Promise<WorkspaceSettings | null> {
    const localSettings = localStorage.getItem(`${LOCAL_SETTINGS_KEY}_${ledger}`);
    const parsedLocal = localSettings ? JSON.parse(localSettings) : null;

    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('workspace_settings')
          .select('settings')
          .eq('user_id', SHARED_USER_ID)
          .eq('ledger', ledger)
          .maybeSingle();
        
        if (!error && data?.settings) {
          localStorage.setItem(`${LOCAL_SETTINGS_KEY}_${ledger}`, JSON.stringify(data.settings));
          return data.settings;
        } else if (!error && !data && parsedLocal) {
          // Sync existing local settings to cloud if cloud is empty
          await this.saveSettings(parsedLocal, ledger);
          return parsedLocal;
        }
      } catch (e) {
        console.error("Settings Sync Error:", e);
      }
    }
    
    return parsedLocal;
  },

  async saveSettings(settings: WorkspaceSettings, ledger: Ledger): Promise<void> {
    localStorage.setItem(`${LOCAL_SETTINGS_KEY}_${ledger}`, JSON.stringify(settings));

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('workspace_settings')
        .upsert({ 
          user_id: SHARED_USER_ID, 
          ledger, 
          settings,
        }, { onConflict: 'user_id,ledger' });
      
      if (error) console.error("Cloud Settings Sync Failed:", error.message);
    }
  }
};
