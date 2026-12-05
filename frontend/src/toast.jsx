import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';

const ToastCtx = createContext(null);
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((type, text) => {
    const id = Math.random();
    setItems((x) => [...x, { id, type, text }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), type === 'err' ? 6000 : 4000);
  }, []);
  const api = { success: (t) => push('ok', t), error: (t) => push('err', t) };
  return (
    <ToastCtx.Provider value={api}>
      {children}
      <div className="fixed inset-x-0 top-3 z-[60] mx-auto flex w-full max-w-[400px] flex-col gap-2 px-3 md:left-auto md:right-4 md:mx-0" role="status" aria-live="polite">
        {items.map((i) => {
          const ok = i.type === 'ok';
          const Icon = ok ? CheckCircle2 : XCircle;
          return (
            <div key={i.id} className={`flex items-start gap-3 overflow-hidden rounded-md border border-line-subtle border-l-4 bg-white p-3.5 text-sm shadow-md ${ok ? 'border-l-ok-icon' : 'border-l-bad-icon'}`}>
              <Icon size={20} strokeWidth={1.75} className={ok ? 'text-ok-icon' : 'text-bad-icon'} />
              <span className="flex-1">{i.text}</span>
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}
