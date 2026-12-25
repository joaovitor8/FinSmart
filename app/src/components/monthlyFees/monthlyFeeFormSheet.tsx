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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/src/components/ui/select";
import { CategorySelect } from "@/src/components/categories/categorySelect";

import { monthlyFeeSchema, type MonthlyFeeInput } from "@/src/lib/schemas";
import { createMonthlyFee, updateMonthlyFee } from "@/src/lib/actions/monthlyFees";
import { dateToInput } from "@/src/lib/format";
import { unwrap } from "@/src/lib/unwrap";
import type { CategoryDTO, MonthlyFeeDTO } from "@/src/lib/types";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fee: MonthlyFeeDTO | null; // null = criar; preenchido = editar
  categories: CategoryDTO[];
};

export function MonthlyFeeFormSheet({ open, onOpenChange, fee, categories }: Props) {
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof monthlyFeeSchema>, unknown, MonthlyFeeInput>({
    resolver: zodResolver(monthlyFeeSchema),
    defaultValues: { name: "", amount: "", categoryId: "", frequency: "Mensal", date: "" },
  });

  useEffect(() => {
    if (fee && open) {
      reset({
        name: fee.name,
        amount: fee.amount,
        categoryId: fee.category.id,
        frequency: fee.frequency as MonthlyFeeInput["frequency"],
        date: dateToInput(fee.date),
      });
    }
  }, [fee, open, reset]);

  const [categoryId, frequency] = useWatch({ control, name: ["categoryId", "frequency"] });

  // Mensalidade é sempre saída: só EXPENSE + BOTH
  const visibleCategories = categories.filter((c) => c.type !== "INCOME");

  const onSubmit = async (data: MonthlyFeeInput) => {
    try {
      if (fee) {
        await unwrap(updateMonthlyFee(fee.id, data));
        toast.success("Mensalidade atualizada!");
      } else {
        await unwrap(createMonthlyFee(data));
        toast.success("Mensalidade salva!");
        reset();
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
            {fee ? "Editar Mensalidade" : "Nova Mensalidade"}
          </SheetTitle>
          <SheetDescription className="text-muted-foreground">
            {fee
              ? "Altere os dados da sua assinatura ou conta fixa."
              : "Adicione uma nova assinatura ou conta fixa ao seu controle."}
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5 px-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="fee-name">Serviço / Nome</Label>
            <Input
              id="fee-name"
              placeholder="Ex: Netflix, Internet, Academia..."
              {...register("name")}
              className="bg-secondary/50 border-border"
            />
            {errors.name && <span className="text-xs text-rose-400">{errors.name.message}</span>}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="fee-amount">Valor (R$)</Label>
            <Input
              id="fee-amount"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="0,00"
              {...register("amount")}
              className="bg-secondary/50 border-border font-mono"
            />
            {errors.amount && (
              <span className="text-xs text-rose-400">{errors.amount.message}</span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex flex-col gap-2 min-w-0">
              <Label htmlFor="fee-category">Categoria</Label>
              <CategorySelect
                id="fee-category"
                categories={visibleCategories}
                value={categoryId}
                onChange={(id) => setValue("categoryId", id, { shouldValidate: true })}
              />
              {errors.categoryId && (
                <span className="text-xs text-rose-400">{errors.categoryId.message}</span>
              )}
            </div>

            <div className="flex flex-col gap-2 min-w-0">
              <Label htmlFor="fee-frequency">Frequência</Label>
              <Select
                value={frequency}
                onValueChange={(v) => setValue("frequency", v as MonthlyFeeInput["frequency"])}
              >
                <SelectTrigger id="fee-frequency" className="bg-secondary/50 border-border">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Mensal">Mensal</SelectItem>
                  <SelectItem value="Anual">Anual</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-2 min-w-0">
              <Label htmlFor="fee-date">Data</Label>
              <Input
                id="fee-date"
                type="date"
                {...register("date")}
                className="bg-secondary/50 border-border"
              />
              {errors.date && <span className="text-xs text-rose-400">{errors.date.message}</span>}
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
            ) : fee ? (
              "Salvar Alterações"
            ) : (
              "Salvar Mensalidade"
            )}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
