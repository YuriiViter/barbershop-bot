import React, { useMemo, useState } from "react";
import { useBookings, useUpdateBookingStatus } from "../hooks/use-bookings";
import { Card, Badge, Button, cn } from "../components/ui";
import { Layout } from "../components/Layout";
import { motion, AnimatePresence } from "framer-motion";
import { format, isToday, isThisWeek, parse } from "date-fns";
import { uk } from "date-fns/locale";
import { Clock, Users, CalendarCheck, TrendingUp, ChevronDown, CheckCircle2, XCircle } from "lucide-react";
import { BookingStatus } from "../types";

export default function Dashboard() {
  const { data: bookings, isLoading, error } = useBookings();
  const updateStatus = useUpdateBookingStatus();
  const [filter, setFilter] = useState<'all' | 'pending' | 'today'>('all');

  const stats = useMemo(() => {
    if (!bookings) return { today: 0, week: 0, pending: 0, confirmed: 0, revenue: 0 };
    
    let today = 0;
    let week = 0;
    let pending = 0;
    let confirmed = 0;
    let revenue = 0;

    const now = new Date();

    bookings.forEach(b => {
      // Parse DD.MM.YYYY
      try {
        const dateObj = parse(b.appointmentDate, 'dd.MM.yyyy', new Date());
        if (isToday(dateObj)) today++;
        if (isThisWeek(dateObj, { weekStartsOn: 1 })) week++;
      } catch (e) {
        // ignore parsing errors
      }

      if (b.status === 'pending') pending++;
      if (b.status === 'confirmed') {
        confirmed++;
        // Rough revenue estimation based on service
        if (b.service.includes('Стрижка')) revenue += 300;
        if (b.service.includes('Борода')) revenue += 200;
        if (b.service.includes('Комбо')) revenue += 450;
      }
    });

    return { today, week, pending, confirmed, revenue };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    if (!bookings) return [];
    let filtered = [...bookings];
    
    // Sort by date and time (newest first for dashboard)
    filtered.sort((a, b) => {
      const dateA = a.appointmentDate.split('.').reverse().join('-');
      const dateB = b.appointmentDate.split('.').reverse().join('-');
      return `${dateB}T${b.appointmentTime}`.localeCompare(`${dateA}T${a.appointmentTime}`);
    });

    if (filter === 'pending') {
      return filtered.filter(b => b.status === 'pending');
    }
    if (filter === 'today') {
      return filtered.filter(b => {
        try {
          return isToday(parse(b.appointmentDate, 'dd.MM.yyyy', new Date()));
        } catch { return false; }
      });
    }
    return filtered;
  }, [bookings, filter]);

  if (error) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center h-64 text-center">
          <XCircle className="w-12 h-12 text-destructive mb-4" />
          <h2 className="text-xl font-bold text-white mb-2">Помилка завантаження</h2>
          <p className="text-muted-foreground">Не вдалося отримати дані записів.</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-white mb-2">Дашборд</h1>
          <p className="text-muted-foreground">Огляд записів та статистика салону.</p>
        </div>
        <div className="flex gap-2">
          <Button 
            variant={filter === 'all' ? 'default' : 'outline'} 
            size="sm" 
            onClick={() => setFilter('all')}
          >
            Всі
          </Button>
          <Button 
            variant={filter === 'pending' ? 'default' : 'outline'} 
            size="sm" 
            onClick={() => setFilter('pending')}
          >
            Очікують ({stats.pending})
          </Button>
          <Button 
            variant={filter === 'today' ? 'default' : 'outline'} 
            size="sm" 
            onClick={() => setFilter('today')}
          >
            Сьогодні ({stats.today})
          </Button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard 
          title="Записів сьогодні" 
          value={isLoading ? "-" : stats.today.toString()} 
          icon={Clock} 
          trend="+2" 
        />
        <StatCard 
          title="Записів на тиждень" 
          value={isLoading ? "-" : stats.week.toString()} 
          icon={CalendarCheck} 
        />
        <StatCard 
          title="Очікують підтвердження" 
          value={isLoading ? "-" : stats.pending.toString()} 
          icon={Users} 
          alert={stats.pending > 0}
        />
        <StatCard 
          title="Орієнтовний дохід" 
          value={isLoading ? "-" : `${stats.revenue} ₴`} 
          icon={TrendingUp} 
          valueClass="text-primary"
        />
      </div>

      {/* Table */}
      <Card className="p-1 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase bg-black/20 text-muted-foreground">
              <tr>
                <th className="px-6 py-4 rounded-tl-xl">Клієнт</th>
                <th className="px-6 py-4">Послуга</th>
                <th className="px-6 py-4">Майстер</th>
                <th className="px-6 py-4">Дата та Час</th>
                <th className="px-6 py-4">Статус</th>
                <th className="px-6 py-4 rounded-tr-xl text-right">Дія</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              <AnimatePresence>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={6} className="px-6 py-4"><div className="h-10 bg-white/5 rounded animate-pulse w-full" /></td>
                    </tr>
                  ))
                ) : filteredBookings.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-muted-foreground">
                      Немає записів за вибраним фільтром
                    </td>
                  </tr>
                ) : (
                  filteredBookings.map((booking, i) => (
                    <motion.tr 
                      key={booking.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="hover:bg-white/[0.02] transition-colors group"
                    >
                      <td className="px-6 py-4">
                        <div className="font-medium text-white">{booking.firstName}</div>
                        {booking.telegramUsername && (
                          <div className="text-xs text-muted-foreground">@{booking.telegramUsername}</div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">{booking.service}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-zinc-800 flex items-center justify-center text-xs">
                            💈
                          </div>
                          {booking.barberName}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-medium">{booking.appointmentDate}</div>
                        <div className="text-muted-foreground">{booking.appointmentTime}</div>
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge status={booking.status} />
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          {booking.status !== 'confirmed' && (
                            <Button 
                              size="sm" 
                              variant="outline" 
                              className="h-8 border-emerald-500/30 text-emerald-500 hover:bg-emerald-500/10 hover:text-emerald-400"
                              onClick={() => updateStatus.mutate({ id: booking.id, status: 'confirmed' })}
                              isLoading={updateStatus.isPending}
                            >
                              <CheckCircle2 className="w-4 h-4 mr-1" />
                              Підтвердити
                            </Button>
                          )}
                          {booking.status !== 'cancelled' && (
                            <Button 
                              size="sm" 
                              variant="ghost" 
                              className="h-8 text-muted-foreground hover:text-red-400 hover:bg-red-500/10"
                              onClick={() => updateStatus.mutate({ id: booking.id, status: 'cancelled' })}
                              isLoading={updateStatus.isPending}
                            >
                              Скасувати
                            </Button>
                          )}
                        </div>
                      </td>
                    </motion.tr>
                  ))
                )}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
      </Card>
    </Layout>
  );
}

function StatCard({ title, value, icon: Icon, trend, alert, valueClass }: any) {
  return (
    <Card className={cn("p-6 relative overflow-hidden", alert && "border-amber-500/30 shadow-[0_0_15px_rgba(245,158,11,0.1)]")}>
      {alert && <div className="absolute top-0 right-0 w-16 h-16 bg-amber-500/10 rounded-bl-full" />}
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground mb-1">{title}</p>
          <h3 className={cn("text-3xl font-display font-bold text-white", valueClass)}>{value}</h3>
        </div>
        <div className="p-3 bg-white/5 rounded-xl text-primary">
          <Icon className="w-5 h-5" />
        </div>
      </div>
      {trend && (
        <div className="mt-4 flex items-center text-sm">
          <span className="text-emerald-400 font-medium">{trend}</span>
          <span className="text-muted-foreground ml-2">з вчорашнього дня</span>
        </div>
      )}
    </Card>
  );
}

function StatusBadge({ status }: { status: BookingStatus }) {
  switch (status) {
    case 'pending': return <Badge variant="warning">Очікує</Badge>;
    case 'confirmed': return <Badge variant="success">Підтверджено</Badge>;
    case 'cancelled': return <Badge variant="danger">Скасовано</Badge>;
    default: return <Badge>{status}</Badge>;
  }
}
