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
import { RadioGroup, RadioGroupItem } from "@/src/components/ui/radio-group";

import { goalSchema, type GoalInput } from "@/src/lib/schemas";
import { goalIcons, goalColors } from "@/src/lib/constants";
import { createGoal, updateGoal } from "@/src/lib/actions/goals";
import { unwrap } from "@/src/lib/unwrap";
import type { GoalDTO } from "@/src/lib/types";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal: GoalDTO | null; // null = criar; preenchido = editar
};

export function GoalFormSheet({ open, onOpenChange, goal }: Props) {
  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof goalSchema>, unknown, GoalInput>({
    resolver: zodResolver(goalSchema),
    defaultValues: { name: "", target: "", icon: "target", color: "emerald" },
  });

  // Preenche o form sempre que abrir uma meta diferente
  useEffect(() => {
    if (goal && open) {
      reset({
        name: goal.name,
        target: goal.target,
        icon: goal.icon as GoalInput["icon"],
        color: goal.color as GoalInput["color"],
      });
    }
  }, [goal, open, reset]);

  const [selectedIcon, selectedColor] = useWatch({ control, name: ["icon", "color"] });

  const onSubmit = async (data: GoalInput) => {
    try {
      if (goal) {
        await unwrap(updateGoal(goal.id, data));
        toast.success("Meta atualizada!");
      } else {
        await unwrap(createGoal(data));
        toast.success("Meta criada com sucesso!");
        reset();
      }
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar a meta.");
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="bg-card border-border w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader className="mb-6">
          <SheetTitle className="text-foreground text-lg">
            {goal ? "Editar Meta" : "Nova Meta"}
          </SheetTitle>
          <SheetDescription className="text-muted-foreground">
            {goal
              ? "Altere os dados do seu objetivo."
              : "Defina um objetivo financeiro para alcançar."}
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6 px-1">
          <div className="flex flex-col gap-2">
            <Label htmlFor="goal-name">Nome do Objetivo</Label>
            <Input
              id="goal-name"
              placeholder="Ex: Viagem para Europa, PS5..."
              {...register("name")}
              className="bg-secondary/50 border-border"
            />
            {errors.name && (
              <span className="text-xs text-rose-400">{errors.name.message}</span>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="goal-target">Quanto você precisa? (R$)</Label>
            <Input
              id="goal-target"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="0,00"
              {...register("target")}
              className="bg-secondary/50 border-border font-mono text-lg"
            />
            {errors.target && (
              <span className="text-xs text-rose-400">{errors.target.message}</span>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <Label id="goal-icon-label">Ícone</Label>
            <RadioGroup
              aria-labelledby="goal-icon-label"
              value={selectedIcon}
              onValueChange={(v) => setValue("icon", v as GoalInput["icon"])}
              className="grid grid-cols-5 gap-2"
            >
              {goalIcons.map((item) => (
                <label
                  key={item.value}
                  className={`flex flex-col items-center justify-center gap-2 rounded-xl border p-2 cursor-pointer transition-all h-20 hover:bg-secondary/80 has-focus-visible:ring-2 has-focus-visible:ring-ring ${
                    selectedIcon === item.value
                      ? "border-emerald-500 bg-emerald-500/10 text-emerald-400"
                      : "border-border bg-secondary/30 text-muted-foreground"
                  }`}
                >
                  <RadioGroupItem value={item.value} className="sr-only" />
                  <item.icon className="h-6 w-6" />
                  <span className="text-[10px] font-medium">{item.label}</span>
                </label>
              ))}
            </RadioGroup>
          </div>

          <div className="flex flex-col gap-3">
            <Label id="goal-color-label">Cor do Card</Label>
            <RadioGroup
              aria-labelledby="goal-color-label"
              value={selectedColor}
              onValueChange={(v) => setValue("color", v as GoalInput["color"])}
              className="flex gap-4"
            >
              {goalColors.map((c) => (
                <label
                  key={c.value}
                  className="relative flex items-center justify-center cursor-pointer group rounded-full has-focus-visible:ring-2 has-focus-visible:ring-ring"
                >
                  <RadioGroupItem value={c.value} className="sr-only" />
                  <span className="sr-only">{c.label}</span>
                  <div
                    className={`h-10 w-10 rounded-full ${c.bg} transition-all ${
                      selectedColor === c.value
                        ? `ring-2 ring-offset-2 ring-offset-card ${c.ring} scale-110`
                        : "opacity-70 group-hover:opacity-100"
                    }`}
                  />
                </label>
              ))}
            </RadioGroup>
          </div>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-emerald-500 text-background hover:bg-emerald-600 font-semibold h-11 shadow-lg shadow-emerald-500/20 mt-4"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Salvando...
              </>
            ) : goal ? (
              "Salvar Alterações"
            ) : (
              "Criar Meta"
            )}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
