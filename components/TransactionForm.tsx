
import React, { useState, useEffect, useRef } from 'react';
import type { Transaction, CategoryMap, AccountConfig } from '../types';
import { getLocalDateString } from '../utils';

interface TransactionFormProps {
  transaction?: Transaction | null;
  onCancel?: () => void;
  categories: CategoryMap;
  themeColor?: string;
  accountConfigs: Record<string, AccountConfig>;
  defaultAccountType: string;
  onSubmit: (t: Transaction) => Promise<void>;
  onUpdate: (t: Transaction) => Promise<void>;
}

const TransactionForm: React.FC<TransactionFormProps> = ({ 
  onSubmit,
  onUpdate, 
  transaction, 
  onCancel, 
  categories, 
  themeColor = 'emerald',
  accountConfigs,
  defaultAccountType
}) => {
  const categoryNames = Object.keys(categories);
  const accountEntries = Object.entries(accountConfigs) as [string, AccountConfig][];
  
  const [amount, setAmount] = useState(transaction?.amount.toString() || '');
  const [date, setDate] = useState(transaction?.date || getLocalDateString());
  const [spending_category, setSpendingCategory] = useState(transaction?.spending_category || categoryNames[0] || '');
  const [sub_category, setSubCategory] = useState(transaction?.sub_category || categories[categoryNames[0]]?.[0] || '');
  
  const initialAccount = (transaction?.account_type && accountConfigs[transaction.account_type])
    ? transaction.account_type
    : (accountConfigs[defaultAccountType] ? defaultAccountType : accountEntries[0]?.[0] || '');
    
  const [selectedAccount, setSelectedAccount] = useState<string>(initialAccount);
  const [remarks, setRemarks] = useState(transaction?.remarks || '');

  // One id per new entry, reused on every retry so a re-tap can't create a duplicate.
  const draftIdRef = useRef<string>(crypto.randomUUID());
  // Ref guard blocks double taps that land before React re-renders the disabled button.
  const submittingRef = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    setSubmitError(null);
    if (transaction) {
      setAmount(transaction.amount.toString());
      setDate(transaction.date);
      setSpendingCategory(transaction.spending_category);
      setSubCategory(transaction.sub_category);
      setSelectedAccount(accountConfigs[transaction.account_type] ? transaction.account_type : (accountEntries[0]?.[0] || ''));
      setRemarks(transaction.remarks);
    } else {
      // Reset form for new entry
      setAmount('');
      setDate(getLocalDateString());
      setSpendingCategory(categoryNames[0] || '');
      setSubCategory(categories[categoryNames[0]]?.[0] || '');
      setSelectedAccount(accountConfigs[defaultAccountType] ? defaultAccountType : (accountEntries[0]?.[0] || ''));
      setRemarks('');
    }
  }, [transaction, defaultAccountType, accountConfigs, categories]);

  useEffect(() => {
    if (!transaction || spending_category !== transaction.spending_category) {
      const availableSubs = categories[spending_category] || [];
      const firstSub = availableSubs[0] || '';
      setSubCategory(firstSub);
    }
  }, [spending_category, categories, transaction]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    if (!amount || !spending_category || !selectedAccount) return;

    const entry: Transaction = {
      id: transaction ? transaction.id : draftIdRef.current,
      amount: parseFloat(amount),
      spending_category,
      sub_category,
      date,
      account_type: selectedAccount,
      remarks,
    };

    submittingRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      if (transaction) {
        await onUpdate(entry);
      } else {
        await onSubmit(entry);
        // Saved: the next entry gets a fresh id.
        draftIdRef.current = crypto.randomUUID();
      }
    } catch (err: any) {
      console.error('Save failed:', err);
      setSubmitError(
        `Couldn't save${err?.message ? ` (${err.message})` : ''}. Check your connection and tap again — it won't be added twice.`
      );
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Amount</label>
          <div className="relative">
            <span className="absolute left-3 top-2.5 text-slate-400 font-medium">$</span>
            <input
              type="number"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={`w-full pl-8 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-${themeColor}-500 outline-none text-lg font-semibold`}
              placeholder="0.00"
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={`w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-${themeColor}-500 outline-none`}
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Category</label>
          <select
            value={spending_category}
            onChange={(e) => setSpendingCategory(e.target.value)}
            className={`w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-${themeColor}-500 outline-none`}
          >
            {categoryNames.map(cat => <option key={cat} value={cat}>{cat}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Sub-Category</label>
          <select
            value={sub_category}
            onChange={(e) => setSubCategory(e.target.value)}
            className={`w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-${themeColor}-500 outline-none`}
          >
            {(categories[spending_category] || []).map(sub => <option key={sub} value={sub}>{sub}</option>)}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">Remarks</label>
        <input
          type="text"
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          className={`w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-${themeColor}-500 outline-none`}
          placeholder="What was this for?"
        />
      </div>

      <div className="space-y-3">
        <label className="block text-sm font-medium text-slate-700">Account Label</label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {accountEntries.map(([type, config]) => (
            <button
              key={type}
              type="button"
              onClick={() => setSelectedAccount(type)}
              className={`text-left px-4 py-3 rounded-xl border text-sm font-medium transition-all flex items-center gap-3 ${
                selectedAccount === type 
                  ? `border-${themeColor}-500 bg-${themeColor}-50 text-${themeColor}-700 ring-1 ring-${themeColor}-500` 
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <span className={`w-2.5 h-2.5 rounded-full ${selectedAccount === type ? `bg-${config.color}-500` : 'bg-slate-200'}`}></span>
              {config.label}
            </button>
          ))}
          {accountEntries.length === 0 && <p className="text-rose-500 text-xs italic">No labels found. Please add one in Settings.</p>}
        </div>
      </div>

      {submitError && (
        <div role="alert" className="text-sm font-medium p-3 bg-rose-50 text-rose-700 border border-rose-100 rounded-xl">
          {submitError}
        </div>
      )}

      <div className="flex gap-3 mt-4">
        {transaction && onCancel && (
          <button type="button" onClick={onCancel} disabled={isSubmitting} className="flex-1 px-4 py-3 border border-slate-200 text-slate-600 font-bold rounded-xl disabled:opacity-50">Cancel</button>
        )}
        <button
          type="submit"
          className={`flex-[2] bg-${themeColor}-600 text-white font-bold py-3.5 rounded-xl shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2`}
          disabled={accountEntries.length === 0 || isSubmitting}
          aria-busy={isSubmitting}
        >
          {isSubmitting && <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />}
          {isSubmitting ? 'Saving…' : transaction ? 'Save Changes' : 'Record Entry'}
        </button>
      </div>
    </form>
  );
};

export default TransactionForm;
