import { useEffect, useRef, useState, useCallback } from 'react';
import { Modal, Button, Input, Badge } from '@/components/ui';
import { Mic, MicOff, Loader2, Check, AlertCircle, Sparkles, Send, RotateCcw, UserPlus, AlertTriangle, FileText, Volume2, VolumeX } from 'lucide-react';
import {
  parseVoice, describeIntent, updateContext, isQueryIntent, isActionIntent,
  type ParsedIntent, type ConversationContext,
} from '@/lib/voiceParser';
import {
  fetchCustomers, createCustomer, addCustomerPayment,
  createPurchase, createExpense, createSalaryLabour, addSalaryPayment,
  fetchSalaryLabour, createContractLabour, addPurchasePayment, fetchPurchases,
  answerVoiceQuery,
  resolveCustomer, resolveSupplier, resolveWorker,
  checkDuplicatePayment, checkDuplicateExpense, checkDuplicatePurchase,
  type ResolvedEntity,
} from '@/lib/data';
import { fmtMoney } from '@/lib/format';

interface VoiceModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  intents?: ParsedIntent[];
  pendingConfirmation?: boolean;
  pendingEntityChoice?: EntityChoice;
}

interface EntityChoice {
  intentIndex: number;
  entityType: 'customer' | 'supplier' | 'worker';
  name: string;
  matches: { id: string; name: string; extra?: string }[];
  question: string;
}

interface PendingAction {
  intent: ParsedIntent;
  resolved?: {
    customer?: ResolvedEntity;
    supplier?: ResolvedEntity;
    worker?: ResolvedEntity;
  };
  duplicateWarning?: string;
  affectedModules: string[];
}

type Stage = 'idle' | 'listening' | 'parsing' | 'awaiting_confirmation' | 'saving' | 'query_answering' | 'awaiting_entity_choice';

let msgId = 0;
const nextId = () => `msg-${++msgId}`;

export function VoiceModal({ open, onClose, onSaved }: VoiceModalProps) {
  const [stage, setStage] = useState<Stage>('idle');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [textInput, setTextInput] = useState('');
  const [error, setError] = useState('');
  const [context, setContext] = useState<ConversationContext>({});
  const [pendingActions, setPendingActions] = useState<PendingAction[]>([]);
  const [entityChoice, setEntityChoice] = useState<EntityChoice | null>(null);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const recognitionRef = useRef<any>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // ---- Text-to-Speech: speak assistant messages aloud ----
  const speak = useCallback((text: string) => {
    if (!voiceEnabled) return;
    try {
      const synth = window.speechSynthesis;
      if (!synth) return;
      synth.cancel(); // cancel any ongoing speech
      const utterance = new SpeechSynthesisUtterance(text);
      // Try to use an Urdu/English voice; fall back to default
      const voices = synth.getVoices();
      const urVoice = voices.find((v) => v.lang.startsWith('ur'));
      const enVoice = voices.find((v) => v.lang.startsWith('en'));
      if (urVoice) utterance.voice = urVoice;
      else if (enVoice) utterance.voice = enVoice;
      utterance.lang = 'ur-PK';
      utterance.rate = 0.95;
      utterance.pitch = 1.0;
      synth.speak(utterance);
    } catch {
      // Speech synthesis not available — silently ignore
    }
  }, [voiceEnabled]);

  const stopSpeaking = useCallback(() => {
    try { window.speechSynthesis?.cancel(); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (open) {
      setStage('idle');
      setMessages([{
        id: nextId(),
        role: 'assistant',
        text: 'Assalam o alaikum! I am your AI Voice Accountant. Speak or type naturally in Urdu, English, Roman Urdu, or Punjabi.\n\nI will check your records before saving, ask if anything is unclear, and confirm before any money moves. Try: "Arsalan has paid 50,000" or "How much cash do we have?"',
      }]);
      setError(''); setTextInput(''); setContext({}); setPendingActions([]); setEntityChoice(null);
    }
  }, [open]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  const addMessage = useCallback((msg: Omit<ChatMessage, 'id'>) => {
    setMessages((prev) => [...prev, { ...msg, id: nextId() }]);
    // Speak assistant messages aloud (strip newlines for cleaner speech)
    if (msg.role === 'assistant' && msg.text) {
      const spoken = msg.text.replace(/\n+/g, '. ').replace(/\s+/g, ' ').trim();
      speak(spoken);
    }
  }, [speak]);

  const startListening = () => {
    setError('');
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { setStage('idle'); return; }
    const recognition = new SR();
    recognitionRef.current = recognition;
    recognition.lang = 'ur-PK';
    recognition.continuous = false;
    recognition.interimResults = false;
    setStage('listening');
    recognition.onresult = (e: any) => handleUserInput(e.results[0][0].transcript);
    recognition.onerror = (e: any) => {
      setError(e.error === 'not-allowed' ? 'Microphone access denied. You can type instead.' : `Voice error: ${e.error}. You can type instead.`);
      setStage('idle');
    };
    recognition.onend = () => { if (stage === 'listening') setStage('idle'); };
    try { recognition.start(); } catch { setStage('idle'); }
  };

  const stopListening = () => recognitionRef.current?.stop();

  // ---- Core handler: parse → resolve entities → check duplicates → confirm ----
  const handleUserInput = async (text: string) => {
    if (!text.trim()) return;
    addMessage({ role: 'user', text });
    setTextInput('');
    setStage('parsing');

    // Small delay for UX
    await new Promise((r) => setTimeout(r, 350));

    const result = parseVoice(text, context);
    const intents = result.intents;

    for (const intent of intents) {
      if (intent.type !== 'unknown') setContext((c) => updateContext(c, intent));
    }

    // Follow-up for missing critical info (never guess)
    if (result.needsFollowUp) {
      addMessage({ role: 'assistant', text: result.needsFollowUp });
      setStage('idle');
      return;
    }

    const queryIntents = intents.filter((i) => isQueryIntent(i.type));
    const actionIntents = intents.filter((i) => isActionIntent(i.type));
    const unknowns = intents.filter((i) => i.type === 'unknown');

    // Answer queries immediately
    if (queryIntents.length > 0) {
      setStage('query_answering');
      for (const qi of queryIntents) {
        try {
          const answer = await answerVoiceQuery(qi);
          addMessage({ role: 'assistant', text: answer });
        } catch {
          addMessage({ role: 'assistant', text: 'Sorry, I could not fetch that information right now.' });
        }
      }
    }

    // Process action intents: resolve entities, check duplicates
    if (actionIntents.length > 0) {
      const actions: PendingAction[] = [];
      for (const intent of actionIntents) {
        const action = await resolveAndCheck(intent);
        actions.push(action);
      }
      setPendingActions(actions);

      // Check if any action needs entity clarification
      const needsChoice = actions.find((a) => a.resolved?.customer?.matches || a.resolved?.supplier?.matches || a.resolved?.worker?.matches);
      if (needsChoice) {
        const resolved = needsChoice.resolved!;
        let entityType: 'customer' | 'supplier' | 'worker' = 'customer';
        let matches: { id: string; name: string; extra?: string }[] = [];
        let name = '';
        if (resolved.customer?.matches) { entityType = 'customer'; matches = resolved.customer.matches; name = resolved.customer.name; }
        else if (resolved.supplier?.matches) { entityType = 'supplier'; matches = resolved.supplier.matches; name = resolved.supplier.name; }
        else if (resolved.worker?.matches) { entityType = 'worker'; matches = resolved.worker.matches; name = resolved.worker.name; }

        const choice: EntityChoice = {
          intentIndex: actions.indexOf(needsChoice),
          entityType, name, matches,
          question: `I found ${matches.length} ${entityType}s matching "${name}". Which one do you mean?`,
        };
        setEntityChoice(choice);
        addMessage({
          role: 'assistant',
          text: choice.question,
          pendingEntityChoice: choice,
        });
        setStage('awaiting_entity_choice');
        return;
      }

      // Check if any action involves a new entity (ask before creating)
      const newEntityAction = actions.find((a) =>
        a.resolved?.customer?.isNew || a.resolved?.supplier?.isNew || a.resolved?.worker?.isNew
      );
      if (newEntityAction) {
        const resolved = newEntityAction.resolved!;
        let entityDesc = '';
        if (resolved.customer?.isNew) entityDesc = `customer "${resolved.customer.name}"`;
        else if (resolved.supplier?.isNew) entityDesc = `supplier "${resolved.supplier.name}"`;
        else if (resolved.worker?.isNew) entityDesc = `worker "${resolved.worker.name}"`;
        addMessage({
          role: 'assistant',
          text: `I don't have a ${entityDesc} in your records yet. I will create a new record for them as part of this transaction. Please confirm to proceed.`,
        });
      }

      // Show rich confirmation summary
      showConfirmationSummary(actions);
      setStage('awaiting_confirmation');
    }

    for (const u of unknowns) {
      addMessage({ role: 'assistant', text: u.reason ?? 'I did not understand that part.' });
    }

    if (actionIntents.length === 0 && queryIntents.length === 0) setStage('idle');
    else if (actionIntents.length === 0) setStage('idle');
  };

  // ---- Resolve entities and check duplicates for a single intent ----
  const resolveAndCheck = async (intent: ParsedIntent): Promise<PendingAction> => {
    const resolved: PendingAction['resolved'] = {};
    const affectedModules: string[] = [];
    let duplicateWarning: string | undefined;

    const today = intent.date ?? new Date().toISOString().slice(0, 10);

    if (intent.type === 'customer_payment' && intent.customer) {
      resolved.customer = await resolveCustomer(intent.customer);
      affectedModules.push('Customer Ledger', 'Cash Book');
      if (resolved.customer.found && resolved.customer.id) {
        const dup = await checkDuplicatePayment('customer', resolved.customer.id, intent.amount ?? 0, today);
        if (dup) duplicateWarning = `A payment of PKR ${fmtMoney(intent.amount ?? 0)} from ${resolved.customer.name} was already recorded on ${today}.`;
      }
    } else if (intent.type === 'purchase') {
      if (intent.supplier) {
        resolved.supplier = await resolveSupplier(intent.supplier);
      }
      affectedModules.push('Purchases', 'Supplier Ledger', 'Cash Book');
      const dup = await checkDuplicatePurchase(intent.amount ?? 0, intent.supplier ?? '', intent.date ?? today);
      if (dup) duplicateWarning = `A purchase of PKR ${fmtMoney(intent.amount ?? 0)} from ${intent.supplier ?? 'this supplier'} on ${intent.date ?? today} may already exist.`;
    } else if (intent.type === 'purchase_payment' && intent.supplier) {
      resolved.supplier = await resolveSupplier(intent.supplier);
      affectedModules.push('Supplier Ledger', 'Cash Book');
    } else if (intent.type === 'expense') {
      affectedModules.push('Expenses', 'Cash Book', 'Profit & Loss');
      const dup = await checkDuplicateExpense(intent.amount ?? 0, intent.category ?? '', today);
      if (dup) duplicateWarning = `An expense of PKR ${fmtMoney(intent.amount ?? 0)} for ${intent.category} on ${today} may already exist.`;
    } else if (intent.type === 'salary_payment' && intent.worker) {
      resolved.worker = await resolveWorker(intent.worker);
      affectedModules.push('Labour Management', 'Cash Book', 'Profit & Loss');
      if (resolved.worker.found && resolved.worker.id) {
        const dup = await checkDuplicatePayment('salary', resolved.worker.id, intent.amount ?? 0, today);
        if (dup) duplicateWarning = `A salary payment of PKR ${fmtMoney(intent.amount ?? 0)} to ${resolved.worker.name} on ${today} was already recorded.`;
      }
    } else if (intent.type === 'contract_labour') {
      if (intent.worker) resolved.worker = await resolveWorker(intent.worker);
      affectedModules.push('Labour Management', 'Cash Book', 'Profit & Loss');
    }

    return { intent, resolved, duplicateWarning, affectedModules };
  };

  // ---- Rich confirmation summary ----
  const showConfirmationSummary = (actions: PendingAction[]) => {
    const lines = actions.map((a, i) => {
      const desc = describeIntent(a.intent);
      const modules = a.affectedModules.length > 0 ? `\n   Updates: ${a.affectedModules.join(', ')}` : '';
      let entityInfo = '';
      if (a.resolved?.customer?.isNew) entityInfo = `\n   New customer "${a.resolved.customer.name}" will be created`;
      if (a.resolved?.supplier?.isNew) entityInfo = `\n   New supplier "${a.resolved.supplier.name}" will be created`;
      if (a.resolved?.worker?.isNew) entityInfo = `\n   New worker "${a.resolved.worker.name}" will be created`;
      let warning = '';
      if (a.duplicateWarning) warning = `\n   Warning: ${a.duplicateWarning}`;
      return `${i + 1}. ${desc}${entityInfo}${modules}${warning}`;
    });
    const summary = actions.length > 1
      ? `I understood ${actions.length} actions:\n${lines.join('\n')}\n\nPlease confirm to save all of them.`
      : `I understood:\n${lines[0]}\n\nPlease confirm to save.`;
    addMessage({ role: 'assistant', text: summary, intents: actions.map((a) => a.intent), pendingConfirmation: true });
  };

  // ---- Handle entity choice selection ----
  const handleEntitySelect = (choice: EntityChoice, selectedId: string) => {
    // Update the pending action with the resolved entity
    setPendingActions((prev) => prev.map((a, i) => {
      if (i !== choice.intentIndex) return a;
      const resolved = { ...a.resolved };
      if (choice.entityType === 'customer' && resolved.customer) {
        resolved.customer = { ...resolved.customer, found: true, id: selectedId, isNew: false, matches: undefined };
      } else if (choice.entityType === 'supplier' && resolved.supplier) {
        resolved.supplier = { ...resolved.supplier, found: true, id: selectedId, isNew: false, matches: undefined };
      } else if (choice.entityType === 'worker' && resolved.worker) {
        resolved.worker = { ...resolved.worker, found: true, id: selectedId, isNew: false, matches: undefined };
      }
      return { ...a, resolved };
    }));
    setEntityChoice(null);
    addMessage({ role: 'assistant', text: 'Got it. Please confirm the transaction below.' });
    // Re-show confirmation with resolved entity
    setTimeout(() => {
      setPendingActions((prev) => { showConfirmationSummary(prev); return prev; });
      setStage('awaiting_confirmation');
    }, 100);
  };

  // ---- Confirm and save ----
  const handleConfirm = async () => {
    stopSpeaking();
    setStage('saving');
    const results: string[] = [];
    for (const action of pendingActions) {
      try {
        await saveIntent(action);
        results.push(`Saved: ${describeIntent(action.intent)}`);
      } catch (err) {
        results.push(`Failed: ${describeIntent(action.intent)} — ${err instanceof Error ? err.message : 'error'}`);
      }
    }
    addMessage({ role: 'assistant', text: results.join('\n') });
    setPendingActions([]);
    setStage('idle');
    onSaved();
  };

  const handleCancel = () => {
    stopSpeaking();
    addMessage({ role: 'assistant', text: 'Okay, I cancelled that. No changes were saved.' });
    setPendingActions([]); setEntityChoice(null); setStage('idle');
  };

  const handleSubmitText = (e: React.FormEvent) => {
    e.preventDefault();
    if (textInput.trim()) handleUserInput(textInput.trim());
  };

  const handleReset = () => {
    stopSpeaking();
    setMessages([{ id: nextId(), role: 'assistant', text: 'Conversation reset. What would you like to do?' }]);
    setContext({}); setPendingActions([]); setEntityChoice(null); setStage('idle');
  };

  const isBusy = stage === 'parsing' || stage === 'saving' || stage === 'query_answering';

  return (
    <Modal open={open} onClose={onClose} title="AI Voice Assistant" size="lg">
      <div className="flex flex-col" style={{ minHeight: '500px', maxHeight: '70vh' }}>
        {/* Chat history */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-3 p-1 mb-3">
          {messages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm whitespace-pre-line ${
                msg.role === 'user'
                  ? 'bg-brand-600 text-white rounded-br-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-bl-sm'
              }`}>
                {msg.intents && msg.intents.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {msg.intents.map((intent, i) => (
                      <Badge key={i} color={isQueryIntent(intent.type) ? 'blue' : 'green'}>
                        {intent.type.replace(/_/g, ' ')}
                      </Badge>
                    ))}
                  </div>
                )}
                {msg.text}
                {/* Entity choice buttons */}
                {msg.pendingEntityChoice && entityChoice && (
                  <div className="mt-3 space-y-1.5">
                    {entityChoice.matches.map((m) => (
                      <button
                        key={m.id}
                        onClick={() => handleEntitySelect(entityChoice, m.id)}
                        className="block w-full text-left px-3 py-2 rounded-lg bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs hover:bg-brand-50 dark:hover:bg-brand-900/20 border border-slate-200 dark:border-slate-700 transition"
                      >
                        <span className="font-medium">{m.name}</span>
                        {m.extra && <span className="text-slate-400 ml-2">{m.extra}</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          {stage === 'parsing' && (
            <div className="flex justify-start">
              <div className="bg-slate-100 dark:bg-slate-800 rounded-2xl rounded-bl-sm px-4 py-3">
                <Loader2 className="w-4 h-4 text-brand-600 animate-spin" />
              </div>
            </div>
          )}
          {(stage === 'saving' || stage === 'query_answering') && (
            <div className="flex justify-start">
              <div className="bg-slate-100 dark:bg-slate-800 rounded-2xl rounded-bl-sm px-4 py-3 text-sm text-slate-500">
                <Loader2 className="w-4 h-4 text-brand-600 animate-spin inline mr-2" />
                {stage === 'saving' ? 'Saving transactions...' : 'Looking up your data...'}
              </div>
            </div>
          )}
        </div>

        {/* Confirmation buttons */}
        {stage === 'awaiting_confirmation' && pendingActions.length > 0 && (
          <div className="flex gap-2 mb-3 p-3 rounded-xl bg-brand-50 dark:bg-brand-900/20 border border-brand-200 dark:border-brand-800">
            <Button onClick={handleConfirm} className="flex-1" size="md"><Check className="w-4 h-4" /> Confirm & Save</Button>
            <Button variant="secondary" onClick={handleCancel}><span className="px-2">Cancel</span></Button>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="mb-3 p-3 rounded-xl bg-red-50 dark:bg-red-900/20 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-red-600">{error}</p>
          </div>
        )}

        {/* Input bar */}
        <div className="flex gap-2 items-end">
          <div className="flex-1">
            <form onSubmit={handleSubmitText} className="flex gap-2">
              <Input value={textInput} onChange={(e) => setTextInput(e.target.value)} placeholder="Type your message..." disabled={isBusy} />
              <Button type="submit" variant="secondary" size="icon" disabled={isBusy || !textInput.trim()}><Send className="w-4 h-4" /></Button>
            </form>
          </div>
          {stage === 'listening' ? (
            <button onClick={stopListening} className="w-12 h-12 rounded-xl bg-red-500 text-white flex items-center justify-center shadow-lg shadow-red-500/30 animate-pulse-ring flex-shrink-0"><MicOff className="w-5 h-5" /></button>
          ) : (
            <button onClick={startListening} disabled={isBusy} className="w-12 h-12 rounded-xl bg-brand-600 text-white flex items-center justify-center shadow-lg shadow-brand-600/30 hover:bg-brand-700 transition disabled:opacity-50 flex-shrink-0"><Mic className="w-5 h-5" /></button>
          )}
          <button onClick={() => { setVoiceEnabled((v) => { const nv = !v; if (nv) stopSpeaking(); return nv; }); }} disabled={isBusy} className={`w-12 h-12 rounded-xl flex items-center justify-center transition disabled:opacity-50 flex-shrink-0 ${voiceEnabled ? 'bg-brand-100 dark:bg-brand-900/30 text-brand-600' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`} title={voiceEnabled ? 'Mute voice output' : 'Unmute voice output'}>{voiceEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}</button>
          <button onClick={handleReset} disabled={isBusy} className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 transition disabled:opacity-50 flex-shrink-0" title="Reset conversation"><RotateCcw className="w-5 h-5" /></button>
        </div>

        {/* Example hints */}
        {messages.length <= 1 && (
          <div className="mt-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
            <p className="text-xs font-medium text-slate-500 mb-2 flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5" /> Try saying:</p>
            <div className="space-y-1">
              {[
                '"Arsalan has paid 50,000"',
                '"I bought marble from Ahmad for 450,000, and I spent 800 on tea"',
                '"Aamir should receive 1,000"',
                '"How much cash do we have?"',
                '"Show Arsalan\'s balance"',
                '"What is this month\'s profit?"',
              ].map((ex, i) => (
                <button key={i} onClick={() => handleUserInput(ex.replace(/"/g, ''))} className="block w-full text-left text-xs text-slate-500 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-900/20 px-2 py-1 rounded-lg transition">{ex}</button>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

// ---- Save intent to database (with entity resolution) ----

async function saveIntent(action: PendingAction): Promise<void> {
  const intent = action.intent;
  const today = intent.date ?? new Date().toISOString().slice(0, 10);

  switch (intent.type) {
    case 'customer_payment': {
      let customerId = action.resolved?.customer?.id;
      let customerName = intent.customer ?? '';
      // If not found or new, create
      if (!customerId) {
        const newCustomer = await createCustomer({ name: customerName, total_bill: 0, advance_received: 0 });
        customerId = newCustomer.id;
      }
      await addCustomerPayment(customerId, intent.amount ?? 0, today, intent.notes);
      break;
    }

    case 'purchase': {
      await createPurchase({
        supplier_name: intent.supplier ?? '',
        supplier_city: intent.city ?? '',
        material_name: intent.material ?? 'Material',
        purchase_amount: intent.amount ?? 0,
        paid_amount: 0,
        purchase_date: today,
        notes: intent.notes ?? '',
      });
      break;
    }

    case 'purchase_payment': {
      if (intent.supplier) {
        const purchases = await fetchPurchases(intent.supplier);
        const purchase = purchases[0];
        if (purchase) {
          await addPurchasePayment(purchase.id, intent.amount ?? 0, today, intent.notes);
        } else {
          throw new Error(`No purchases found for supplier "${intent.supplier}". Create a purchase first.`);
        }
      } else {
        throw new Error('Which supplier is this payment for?');
      }
      break;
    }

    case 'expense': {
      await createExpense({
        category: intent.category ?? 'miscellaneous',
        amount: intent.amount ?? 0,
        expense_date: today,
        notes: intent.notes ?? '',
      });
      break;
    }

    case 'salary_payment': {
      let workerId = action.resolved?.worker?.id;
      if (!workerId && intent.worker) {
        const newWorker = await createSalaryLabour({ employee_name: intent.worker, monthly_salary: 0 });
        workerId = newWorker.id;
      }
      if (workerId) {
        await addSalaryPayment(workerId, intent.amount ?? 0, today, intent.isAdvance ?? false, intent.notes);
      } else {
        throw new Error('Which worker is this salary payment for?');
      }
      break;
    }

    case 'contract_labour': {
      await createContractLabour({
        worker_name: intent.worker ?? 'Worker',
        work_type: intent.workType ?? 'other',
        quantity: intent.quantity ?? 0,
        unit: intent.unit ?? '',
        rate: intent.rate ?? 0,
        paid_amount: intent.paid ?? 0,
        payment_date: today,
        remarks: intent.notes ?? '',
      });
      break;
    }

    default:
      throw new Error(`Cannot save intent type: ${intent.type}`);
  }
}
