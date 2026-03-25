import React, { useState } from "react";
import { useBarbers, useCreateBarber, useUpdateBarber, useDeactivateBarber } from "../hooks/use-barbers";
import { Card, Button, Input, Badge, Modal } from "../components/ui";
import { Layout } from "../components/Layout";
import { motion } from "framer-motion";
import { Plus, Scissors, Trash2, Power, UserPlus } from "lucide-react";

export default function Barbers() {
  const { data: barbers, isLoading } = useBarbers();
  const createBarber = useCreateBarber();
  const updateBarber = useUpdateBarber();
  const deactivateBarber = useDeactivateBarber();

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newBarberName, setNewBarberName] = useState("");

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBarberName.trim()) return;
    await createBarber.mutateAsync({ name: newBarberName });
    setIsAddModalOpen(false);
    setNewBarberName("");
  };

  const activeBarbers = barbers?.filter(b => b.active) || [];
  const inactiveBarbers = barbers?.filter(b => !b.active) || [];

  return (
    <Layout>
      <div className="mb-8 flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold text-white mb-2">Команда</h1>
          <p className="text-muted-foreground">Управління майстрами салону.</p>
        </div>
        <Button onClick={() => setIsAddModalOpen(true)} className="gap-2">
          <Plus className="w-4 h-4" />
          Додати майстра
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <h2 className="text-xl font-display font-semibold text-white">Активні майстри</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {isLoading ? (
              [1,2,3].map(i => <div key={i} className="h-32 bg-card/50 rounded-2xl animate-pulse" />)
            ) : activeBarbers.length === 0 ? (
              <p className="text-muted-foreground col-span-2 py-8 text-center bg-card/30 rounded-2xl border border-white/5 border-dashed">
                Немає активних майстрів
              </p>
            ) : (
              activeBarbers.map((barber, i) => (
                <BarberCard 
                  key={barber.id} 
                  barber={barber} 
                  delay={i * 0.1}
                  onToggle={() => updateBarber.mutate({ id: barber.id, active: false })}
                  isToggling={updateBarber.isPending}
                />
              ))
            )}
          </div>

          {inactiveBarbers.length > 0 && (
            <>
              <h2 className="text-xl font-display font-semibold text-white mt-12 opacity-50">Неактивні</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 opacity-70">
                {inactiveBarbers.map((barber) => (
                  <BarberCard 
                    key={barber.id} 
                    barber={barber} 
                    onToggle={() => updateBarber.mutate({ id: barber.id, active: true })}
                    isToggling={updateBarber.isPending}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        <div>
          <Card className="p-6 sticky top-6 bg-gradient-to-b from-primary/10 to-card border-primary/20">
            <div className="w-12 h-12 bg-primary/20 text-primary rounded-xl flex items-center justify-center mb-4">
              <Scissors className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-display font-bold text-white mb-2">Про майстрів</h3>
            <p className="text-muted-foreground text-sm leading-relaxed mb-6">
              Майстри, додані тут, автоматично стають доступними для вибору в Telegram-боті. 
              Якщо майстер у відпустці або більше не працює, просто переведіть його в статус "Неактивний", щоб зберегти історію записів.
            </p>
            <div className="flex items-center gap-4 text-sm font-medium text-white">
              <div className="flex-1 bg-black/40 p-3 rounded-lg border border-white/5 text-center">
                <span className="block text-2xl font-bold text-primary mb-1">{activeBarbers.length}</span>
                Активних
              </div>
              <div className="flex-1 bg-black/40 p-3 rounded-lg border border-white/5 text-center">
                <span className="block text-2xl font-bold text-white mb-1">{barbers?.length || 0}</span>
                Всього
              </div>
            </div>
          </Card>
        </div>
      </div>

      <Modal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} title="Новий майстер">
        <form onSubmit={handleCreate} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-2">Ім'я майстра</label>
            <Input 
              autoFocus
              placeholder="Напр. Олександр" 
              value={newBarberName}
              onChange={(e) => setNewBarberName(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-3">
            <Button type="button" variant="ghost" onClick={() => setIsAddModalOpen(false)}>Скасувати</Button>
            <Button type="submit" isLoading={createBarber.isPending} className="gap-2">
              <UserPlus className="w-4 h-4" />
              Додати
            </Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}

function BarberCard({ barber, delay = 0, onToggle, isToggling }: any) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay }}
    >
      <Card className="p-5 flex flex-col h-full hover:border-primary/30 transition-colors group">
        <div className="flex justify-between items-start mb-4">
          <div className="w-12 h-12 rounded-full bg-zinc-800 border border-white/10 flex items-center justify-center text-xl shadow-inner">
            💈
          </div>
          {barber.active ? (
            <Badge variant="success">Активний</Badge>
          ) : (
            <Badge variant="outline" className="text-muted-foreground">Неактивний</Badge>
          )}
        </div>
        
        <h3 className="text-xl font-bold text-white mb-1">{barber.name}</h3>
        <p className="text-sm text-muted-foreground mb-6 flex-1">
          ID: {barber.id}
        </p>

        <div className="flex gap-2 pt-4 border-t border-white/5">
          <Button 
            variant="outline" 
            size="sm" 
            className="flex-1 text-xs h-9"
            onClick={onToggle}
            isLoading={isToggling}
          >
            <Power className="w-3.5 h-3.5 mr-2" />
            {barber.active ? "Вимкнути" : "Активувати"}
          </Button>
        </div>
      </Card>
    </motion.div>
  );
}
