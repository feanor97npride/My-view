"use client";

import { useEffect, useRef } from "react";
import { formatCurrencyBRL, type FinanceTransaction } from "@/lib/finance-model";

type Props = {
  tx: FinanceTransaction; // belongs to a series
  onCancel: () => void;
  onConfirm: (includeFuture: boolean) => void;
};

// Asks what to delete when the transaction repeats. Nothing is deleted unless one of the two options is chosen.
export default function FinanceDeleteDialog({ tx, onCancel, onConfirm }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    cancelRef.current?.focus(); // showModal focuses the first button, which deletes
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="finance-delete-title"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-line-strong bg-card p-0 text-ink shadow-2xl backdrop:bg-black/45"
    >
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <div>
          <h2 id="finance-delete-title" className="m-0 font-display text-lg font-bold">Excluir lançamento da série?</h2>
          <p className="mt-1.5 text-sm text-mute">
            “{tx.title}” ({formatCurrencyBRL(tx.amountCents)}) se repete em outros meses. O que você quer excluir?
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <button type="button" onClick={() => onConfirm(false)} className="btn spring-btn min-h-11 w-full">
            Só este mês
          </button>
          <button type="button" onClick={() => onConfirm(true)} className="btn spring-btn min-h-11 w-full text-[var(--red-fg)]">
            Este e os próximos, encerrando a série
          </button>
          <button ref={cancelRef} type="button" onClick={onCancel} className="btn spring-btn min-h-11 w-full">
            Cancelar, não excluir nada
          </button>
        </div>
      </div>
    </dialog>
  );
}
