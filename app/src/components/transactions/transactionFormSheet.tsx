"use client";

import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

import { Button } from "@/src/components/ui/button";
import { Input } from "@/src/components/ui/input";
import { Label } from "@/src/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/src/components/ui/sheet";
import { CategorySelect } from "@/src/components/categories/categorySelect";

import { transactionSchema, type TransactionInput } from "@/src/lib/schemas";
import { createTransaction, updateTransaction } from "@/src/lib/actions/transactions";
import { dateToInput } from "@/src/lib/format";
import { todayInput } from "@/src/lib/period";
import { unwrap } from "@/src/lib/unwrap";
import type { CategoryDTO, TransactionDTO } from "@/src/lib/types";

const TYPES = [
  { value: "EXPENSE", label: "Saída", active: "bg-rose-500/20 text-rose-400" },
  { value: "INCOME", label: "Entrada", active: "bg-emerald-500/20 text-emerald-400" },
] as const;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction: TransactionDTO | null; // null = criar; preenchido = editar
  categories: CategoryDTO[];
};

export function TransactionFormSheet({ open, onOpenChange, transaction, categories }: Props) {
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof transactionSchema>, unknown, TransactionInput>({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      type: "EXPENSE",
      amount: "",
      description: "",
      categoryId: "",
      date: todayInput(),
    },
  });

  useEffect(() => {
    if (transaction && open) {
      reset({
        type: transaction.type,
        amount: transaction.amount,
        description: transaction.description,
        categoryId: transaction.category.id,
        date: dateToInput(transaction.date),
      });
    }
  }, [transaction, open, reset]);

  const [type, categoryId] = useWatch({ control, name: ["type", "categoryId"] });

  // Filtra categorias pelo tipo atual (BOTH aparece em ambos)
  const visibleCategories = categories.filter((c) => c.type === type || c.type === "BOTH");

  const changeType = (next: TransactionInput["type"]) => {
    if (next === type) return;
    setValue("type", next);
    // Só uma categoria "Ambos" continua valendo no outro tipo
    if (categories.find((c) => c.id === categoryId)?.type !== "BOTH") setValue("categoryId", "");
  };

  const onSubmit = async (data: TransactionInput) => {
    try {
      if (transaction) {
        await unwrap(updateTransaction(transaction.id, data));
        toast.success("Lançamento atualizado!");
      } else {
        await unwrap(createTransaction(data));
        toast.success("Lançamento salvo!");
        // Mantém tipo, categoria e data para lançar vários seguidos
        reset({ ...data, description: "", amount: "" });
      }
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar.");
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="bg-card border-border w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader className="mb-6">
          <SheetTitle className="text-foreground text-lg">
            {transaction ? "Editar Lançamento" : "Novo Lançamento"}
          </SheetTitle>
          <SheetDescription className="text-muted-foreground">
            {transaction
              ? "Altere os dados deste lançamento."
              : "Registre uma entrada ou saída do seu dinheiro."}
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5 px-2">
          {/* Toggle entrada/saída */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-secondary/50">
            {TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                aria-pressed={type === t.value}
                onClick={() => changeType(t.value)}
                className={`py-2 rounded-md text-sm font-medium transition ${
                  type === t.value ? t.active : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="tx-description">Descrição</Label>
            <Input
              id="tx-description"
              placeholder="Ex: Almoço, Uber, Salário..."
              {...register("description")}
              className="bg-secondary/50 border-border"
            />
            {errors.description && (
              <span className="text-xs text-rose-400">{errors.description.message}</span>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="tx-amount">Valor (R$)</Label>
            <Input
              id="tx-amount"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="0,00"
              {...register("amount")}
              className="bg-secondary/50 border-border font-mono text-lg"
            />
            {errors.amount && (
              <span className="text-xs text-rose-400">{errors.amount.message}</span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2 min-w-0">
              <Label htmlFor="tx-category">Categoria</Label>
              <CategorySelect
                id="tx-category"
                categories={visibleCategories}
                value={categoryId}
                onChange={(id) => setValue("categoryId", id, { shouldValidate: true })}
              />
              {errors.categoryId && (
                <span className="text-xs text-rose-400">{errors.categoryId.message}</span>
              )}
            </div>

            <div className="flex flex-col gap-2 min-w-0">
              <Label htmlFor="tx-date">Data</Label>
              <Input
                id="tx-date"
                type="date"
                {...register("date")}
                className="bg-secondary/50 border-border"
              />
              {errors.date && (
                <span className="text-xs text-rose-400">{errors.date.message}</span>
              )}
            </div>
          </div>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-emerald-500 text-background hover:bg-emerald-600 font-semibold h-11 shadow-lg shadow-emerald-500/20 mt-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Salvando...
              </>
            ) : transaction ? (
              "Salvar Alterações"
            ) : (
              "Salvar Lançamento"
            )}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
