import { useListSessions, getListSessionsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { History, DollarSign, Hash, BarChart3, Clock, Package } from "lucide-react";

const formatCurrency = (val: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(val);

const formatDuration = (seconds: number | null) => {
  if (seconds === null) return "—";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

const PACKAGE_COLOR: Record<string, string> = {
  micro: "border-muted-foreground text-muted-foreground",
  pump: "border-secondary text-secondary",
  trending: "border-yellow-400 text-yellow-400",
  moon: "border-primary text-primary",
};

export default function Sessions() {
  const { data, isLoading } = useListSessions({
    query: {
      refetchInterval: 5000,
      queryKey: getListSessionsQueryKey(),
    },
  });

  const sessions = data?.sessions ?? [];
  const totalVolume = data?.totalVolume ?? 0;
  const totalTrades = data?.totalTrades ?? 0;
  const totalSessions = data?.totalSessions ?? 0;

  return (
    <div className="min-h-screen bg-background text-foreground font-mono p-4 md:p-6 max-w-7xl mx-auto space-y-6">

      {/* Header */}
      <header className="flex items-center gap-3 pb-4 border-b border-border">
        <div className="h-10 w-10 bg-primary/10 text-primary flex items-center justify-center border border-primary">
          <History className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-primary uppercase">Session History</h1>
          <p className="text-xs text-muted-foreground">All past bot runs stored on-chain</p>
        </div>
      </header>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-border bg-card rounded-none shadow-none">
          <CardContent className="p-4 space-y-2">
            <div className="h-9 w-9 flex items-center justify-center border border-primary bg-primary/10 text-primary">
              <BarChart3 className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Total Sessions</p>
            <p className="text-2xl font-bold tabular-nums" data-testid="text-total-sessions">
              {totalSessions.toLocaleString()}
            </p>
          </CardContent>
        </Card>
        <Card className="border-border bg-card rounded-none shadow-none">
          <CardContent className="p-4 space-y-2">
            <div className="h-9 w-9 flex items-center justify-center border border-primary bg-primary/10 text-primary">
              <DollarSign className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">All-Time Volume</p>
            <p className="text-2xl font-bold text-primary tabular-nums" data-testid="text-all-time-volume">
              {formatCurrency(totalVolume)}
            </p>
          </CardContent>
        </Card>
        <Card className="border-border bg-card rounded-none shadow-none">
          <CardContent className="p-4 space-y-2">
            <div className="h-9 w-9 flex items-center justify-center border border-primary bg-primary/10 text-primary">
              <Hash className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">All-Time Trades</p>
            <p className="text-2xl font-bold tabular-nums" data-testid="text-all-time-trades">
              {totalTrades.toLocaleString()}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Session table */}
      <Card className="border-border bg-card rounded-none shadow-none">
        <CardHeader className="border-b border-border py-3 px-4 bg-background">
          <CardTitle className="text-xs font-bold flex items-center gap-2 text-muted-foreground uppercase tracking-wider">
            <History className="h-3.5 w-3.5" /> Runs ({sessions.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 text-center text-muted-foreground text-sm italic">Loading sessions...</div>
          ) : sessions.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-muted-foreground/60 italic text-sm">No sessions yet.</p>
              <p className="text-muted-foreground/40 text-xs">Start the bot on the Dashboard to record your first session.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground uppercase tracking-wider">
                    <th className="text-left px-4 py-3 font-medium">#</th>
                    <th className="text-left px-4 py-3 font-medium">Package</th>
                    <th className="text-left px-4 py-3 font-medium">Network</th>
                    <th className="text-left px-4 py-3 font-medium">Started</th>
                    <th className="text-left px-4 py-3 font-medium">Duration</th>
                    <th className="text-right px-4 py-3 font-medium">Trades</th>
                    <th className="text-right px-4 py-3 font-medium">Volume</th>
                    <th className="text-left px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((session, i) => (
                    <tr
                      key={session.id}
                      className="border-b border-border/50 hover:bg-white/5 transition-colors"
                      data-testid={`row-session-${session.id}`}
                    >
                      <td className="px-4 py-3 text-muted-foreground tabular-nums">{session.id}</td>
                      <td className="px-4 py-3">
                        <Badge
                          variant="outline"
                          className={`rounded-none uppercase font-mono text-xs ${PACKAGE_COLOR[session.package] ?? ""}`}
                          data-testid={`badge-package-${session.id}`}
                        >
                          {session.package}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <span className={session.network === "devnet" ? "text-primary" : "text-destructive"}>
                          {session.network.toUpperCase()}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground tabular-nums">
                        {formatDate(session.startedAt)}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground tabular-nums">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3 shrink-0" />
                          {formatDuration(session.durationSeconds)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {session.tradeCount.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-bold text-primary">
                        {formatCurrency(session.totalVolume)}
                      </td>
                      <td className="px-4 py-3">
                        {session.stoppedAt ? (
                          <Badge variant="outline" className="rounded-none text-muted-foreground border-muted-foreground/30 uppercase text-xs">
                            Done
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="rounded-none text-primary border-primary uppercase text-xs">
                            <span className="relative flex h-2 w-2 mr-1.5">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
                            </span>
                            Live
                          </Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {sessions.some((s) => s.tokenAddress) && (
        <Card className="border-border bg-card rounded-none shadow-none">
          <CardHeader className="border-b border-border py-3 px-4 bg-background">
            <CardTitle className="text-xs font-bold flex items-center gap-2 text-muted-foreground uppercase tracking-wider">
              <Package className="h-3.5 w-3.5" /> Token Addresses Used
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-2">
            {Array.from(new Set(sessions.filter((s) => s.tokenAddress).map((s) => s.tokenAddress!))).map((addr) => (
              <div key={addr} className="flex items-center gap-2 text-xs font-mono text-muted-foreground break-all">
                <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0"></span>
                {addr}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
