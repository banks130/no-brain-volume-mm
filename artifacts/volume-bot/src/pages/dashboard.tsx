import { useState, useEffect, useRef, useCallback } from "react";
import {
  useGetBotStatus,
  useGetBotLogs,
  useStartBot,
  useStopBot,
  getGetBotStatusQueryKey,
  useHealthCheck,
} from "@workspace/api-client-react";
import { useVolumeBotWs } from "@/hooks/use-volume-bot-ws";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Terminal,
  Activity,
  DollarSign,
  Power,
  Square,
  BarChart3,
  Hash,
  Clock,
  Wifi,
  WifiOff,
  Trash2,
} from "lucide-react";
import { BotStartInputPackage, type LogEntry } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";

const formatCurrency = (val: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(val);

const formatUptime = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
};

const PACKAGE_LABELS: Record<string, string> = {
  micro: "Micro — 0.1 SOL devnet / 2 SOL mainnet",
  pump: "Pump — 0.2 SOL devnet / 4 SOL mainnet",
  trending: "Trending — 0.5 SOL devnet / 8 SOL mainnet",
  moon: "Moon — 1.0 SOL devnet / 15 SOL mainnet",
};

const SOL_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export default function Dashboard() {
  const { toast } = useToast();

  const { data: statusData, refetch: refetchStatus } = useGetBotStatus({
    query: { refetchInterval: 2000, queryKey: getGetBotStatusQueryKey() },
  });
  const { data: logsData } = useGetBotLogs();
  const { data: health } = useHealthCheck();

  const startBot = useStartBot();
  const stopBot = useStopBot();

  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [selectedPackage, setSelectedPackage] = useState<BotStartInputPackage>(
    BotStartInputPackage.micro,
  );
  const [tokenAddress, setTokenAddress] = useState("");
  const [tokenAddressError, setTokenAddressError] = useState("");

  const [liveVolume, setLiveVolume] = useState({
    wallVolume: 0,
    phaseVolume: 0,
    totalVolume: 0,
    tradeCount: 0,
    uptime: 0,
  });
  const [isLiveRunning, setIsLiveRunning] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);

  useEffect(() => {
    if (logsData?.logs) setLogs(logsData.logs);
  }, [logsData]);

  useEffect(() => {
    if (statusData) {
      setIsLiveRunning(statusData.running);
      setLiveVolume({
        wallVolume: statusData.wallVolume ?? 0,
        phaseVolume: statusData.phaseVolume ?? 0,
        totalVolume: statusData.totalVolume ?? 0,
        tradeCount: statusData.tradeCount ?? 0,
        uptime: statusData.uptime ?? 0,
      });
    }
  }, [statusData]);

  const onLog = useCallback((log: LogEntry) => {
    setLogs((prev) => [...prev, log].slice(-1000));
  }, []);

  const onVolume = useCallback(
    (volume: { wallVolume: number; phaseVolume: number; totalVolume: number; tradeCount?: number; uptime?: number }) => {
      setLiveVolume((prev) => ({
        wallVolume: volume.wallVolume ?? prev.wallVolume,
        phaseVolume: volume.phaseVolume ?? prev.phaseVolume,
        totalVolume: volume.totalVolume ?? prev.totalVolume,
        tradeCount: volume.tradeCount ?? prev.tradeCount,
        uptime: volume.uptime ?? prev.uptime,
      }));
    },
    [],
  );

  const onStatus = useCallback(
    (running: boolean) => {
      setIsLiveRunning(running);
      if (!running) refetchStatus();
    },
    [refetchStatus],
  );

  const onConnect = useCallback(() => setWsConnected(true), []);
  const onDisconnect = useCallback(() => setWsConnected(false), []);

  useVolumeBotWs({ onLog, onVolume, onStatus, onConnect, onDisconnect });

  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (autoScroll && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs, autoScroll]);

  const validateTokenAddress = (val: string) => {
    if (!val) { setTokenAddressError(""); return true; }
    if (!SOL_ADDRESS_RE.test(val)) {
      setTokenAddressError("Invalid Solana address format");
      return false;
    }
    setTokenAddressError("");
    return true;
  };

  const handleStart = () => {
    if (tokenAddress && !validateTokenAddress(tokenAddress)) return;
    startBot.mutate(
      { data: { package: selectedPackage, tokenAddress: tokenAddress || null } },
      {
        onSuccess: (res) => {
          if (res.success) {
            toast({ title: "Bot started", description: res.message });
          } else {
            toast({ title: "Start failed", description: res.message, variant: "destructive" });
          }
        },
        onError: () => {
          toast({ title: "Error", description: "Failed to reach the server.", variant: "destructive" });
        },
      },
    );
  };

  const handleStop = () => {
    stopBot.mutate(undefined, {
      onSuccess: (res) => {
        toast({ title: "Bot stopped", description: res.message });
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to stop bot.", variant: "destructive" });
      },
    });
  };

  const levelColor = (level: string) => {
    if (level === "error") return "text-red-500";
    if (level === "warn") return "text-yellow-400";
    return "text-primary";
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-mono p-4 md:p-6 gap-5 max-w-7xl mx-auto">

      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-4 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 bg-primary/10 text-primary flex items-center justify-center border border-primary">
            <Activity className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-primary uppercase">Volume Bot</h1>
            <div className="text-xs text-muted-foreground flex items-center gap-2">
              <span className="flex h-2 w-2 rounded-full bg-green-500"></span>
              {health?.status === "ok" ? "SYSTEM ONLINE" : "SYSTEM OFFLINE"}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {/* WS connection */}
          <div
            className={`flex items-center gap-1.5 text-xs px-3 py-1.5 border ${wsConnected ? "border-primary/40 text-primary" : "border-muted text-muted-foreground"}`}
            data-testid="status-ws"
          >
            {wsConnected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
            {wsConnected ? "WS LIVE" : "WS RECONNECTING"}
          </div>

          {/* Network badge */}
          {statusData?.network === "devnet" ? (
            <Badge variant="outline" className="border-primary text-primary bg-primary/10 rounded-none px-3 py-1 font-mono uppercase" data-testid="badge-network">
              DEVNET
            </Badge>
          ) : statusData?.network === "mainnet-beta" ? (
            <Badge variant="outline" className="border-destructive text-destructive bg-destructive/10 rounded-none px-3 py-1 font-mono uppercase" data-testid="badge-network">
              MAINNET-BETA
            </Badge>
          ) : (
            <Badge variant="outline" className="rounded-none font-mono" data-testid="badge-network">—</Badge>
          )}

          {/* Running status */}
          <div className="flex items-center gap-2 px-4 py-2 border border-border bg-card" data-testid="status-running">
            <span className="text-xs text-muted-foreground">STATUS</span>
            {isLiveRunning ? (
              <span className="flex items-center gap-2 text-primary font-bold text-sm">
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-primary"></span>
                </span>
                RUNNING
              </span>
            ) : (
              <span className="flex items-center gap-2 text-destructive font-bold text-sm">
                <span className="h-3 w-3 rounded-full bg-destructive"></span>
                STOPPED
              </span>
            )}
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* Left column: controls + stats */}
        <div className="lg:col-span-1 space-y-4">

          {/* Controls */}
          <Card className="border-border bg-card rounded-none shadow-none">
            <CardHeader className="border-b border-border pb-3">
              <CardTitle className="text-xs font-bold flex items-center gap-2 text-muted-foreground uppercase tracking-wider">
                <Power className="h-3.5 w-3.5" /> Controls
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-5 space-y-4">

              {/* Package */}
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground uppercase tracking-wider">Package</label>
                <Select
                  value={selectedPackage}
                  onValueChange={(val) => setSelectedPackage(val as BotStartInputPackage)}
                  disabled={isLiveRunning}
                >
                  <SelectTrigger
                    className="w-full rounded-none border-border bg-background focus:ring-primary font-mono text-sm"
                    data-testid="select-package"
                  >
                    <SelectValue placeholder="Select package" />
                  </SelectTrigger>
                  <SelectContent className="rounded-none border-border bg-popover font-mono">
                    <SelectItem value={BotStartInputPackage.micro}>Micro</SelectItem>
                    <SelectItem value={BotStartInputPackage.pump}>Pump</SelectItem>
                    <SelectItem value={BotStartInputPackage.trending}>Trending</SelectItem>
                    <SelectItem value={BotStartInputPackage.moon}>Moon</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">{PACKAGE_LABELS[selectedPackage]}</p>
              </div>

              {/* Token address */}
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground uppercase tracking-wider">
                  Token Address <span className="normal-case text-muted-foreground/60">(optional)</span>
                </label>
                <Input
                  value={tokenAddress}
                  onChange={(e) => {
                    setTokenAddress(e.target.value);
                    if (e.target.value) validateTokenAddress(e.target.value);
                    else setTokenAddressError("");
                  }}
                  placeholder="Paste Solana mint address..."
                  disabled={isLiveRunning}
                  className="rounded-none border-border bg-background font-mono text-xs placeholder:text-muted-foreground/40 focus-visible:ring-primary"
                  data-testid="input-token-address"
                />
                {tokenAddressError && (
                  <p className="text-xs text-destructive">{tokenAddressError}</p>
                )}
                {statusData?.tokenAddress && isLiveRunning && (
                  <p className="text-xs text-primary/70 truncate">
                    Active: {statusData.tokenAddress}
                  </p>
                )}
              </div>

              {/* Start / Stop */}
              <div className="grid grid-cols-2 gap-2 pt-2">
                <Button
                  onClick={handleStart}
                  disabled={isLiveRunning || startBot.isPending}
                  className="rounded-none bg-primary text-primary-foreground hover:bg-primary/90 font-bold uppercase tracking-wider text-sm"
                  data-testid="button-start"
                >
                  <Power className="mr-1.5 h-4 w-4" /> Start
                </Button>
                <Button
                  onClick={handleStop}
                  disabled={!isLiveRunning || stopBot.isPending}
                  variant="destructive"
                  className="rounded-none font-bold uppercase tracking-wider text-sm"
                  data-testid="button-stop"
                >
                  <Square className="mr-1.5 h-4 w-4" /> Stop
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Stats grid */}
          <div className="grid grid-cols-2 gap-3">
            <StatCard
              icon={<BarChart3 className="h-5 w-5" />}
              label="Wall Volume"
              value={formatCurrency(liveVolume.wallVolume)}
              testId="text-wall-volume"
              accent="secondary"
            />
            <StatCard
              icon={<Activity className="h-5 w-5" />}
              label="Phase Volume"
              value={formatCurrency(liveVolume.phaseVolume)}
              testId="text-phase-volume"
              accent="secondary"
            />
            <StatCard
              icon={<DollarSign className="h-5 w-5" />}
              label="Total Volume"
              value={formatCurrency(liveVolume.totalVolume)}
              testId="text-total-volume"
              accent="primary"
              highlight
            />
            <StatCard
              icon={<Hash className="h-5 w-5" />}
              label="Trade Count"
              value={(liveVolume.tradeCount ?? 0).toLocaleString()}
              testId="text-trade-count"
              accent="primary"
            />
          </div>

          {/* Uptime */}
          {isLiveRunning && (
            <div className="flex items-center gap-2 px-4 py-3 border border-border bg-card text-sm" data-testid="text-uptime">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground text-xs uppercase tracking-wider">Uptime</span>
              <span className="ml-auto text-foreground font-mono">{formatUptime(liveVolume.uptime)}</span>
            </div>
          )}
        </div>

        {/* Right column: live terminal */}
        <div className="lg:col-span-2 flex flex-col" style={{ minHeight: "520px" }}>
          <Card className="border-border bg-card rounded-none shadow-none flex-1 flex flex-col">
            <CardHeader className="border-b border-border py-3 px-4 bg-background shrink-0">
              <div className="flex justify-between items-center">
                <CardTitle className="text-xs font-bold flex items-center gap-2 text-muted-foreground uppercase tracking-wider">
                  <Terminal className="h-3.5 w-3.5" /> Live Terminal
                  {logs.length > 0 && (
                    <span className="text-muted-foreground/50 normal-case">({logs.length})</span>
                  )}
                </CardTitle>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setAutoScroll((p) => !p)}
                    className={`text-xs px-2 py-1 border ${autoScroll ? "border-primary text-primary" : "border-muted-foreground/30 text-muted-foreground"}`}
                    data-testid="button-autoscroll"
                  >
                    AUTO
                  </button>
                  <button
                    onClick={() => setLogs([])}
                    className="text-xs px-2 py-1 border border-muted-foreground/30 text-muted-foreground hover:border-destructive hover:text-destructive transition-colors"
                    data-testid="button-clear-logs"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0 flex-1 relative bg-black overflow-hidden">
              <div
                ref={scrollRef}
                className="absolute inset-0 overflow-y-auto p-3 space-y-0.5 font-mono text-xs"
                data-testid="log-container"
              >
                {logs.length === 0 ? (
                  <div className="text-muted-foreground/50 italic p-1">Waiting for connection...</div>
                ) : (
                  logs.map((log, i) => (
                    <div key={i} className="flex gap-3 hover:bg-white/5 px-2 -mx-2 py-0.5 rounded-sm">
                      <span className="text-muted-foreground/60 shrink-0 tabular-nums">
                        {log.timestamp
                          ? new Date(log.timestamp).toLocaleTimeString("en-US", { hour12: false })
                          : "??:??:??"}
                      </span>
                      <span className={`shrink-0 w-14 uppercase font-bold ${levelColor(log.level)}`}>
                        [{log.level ?? "info"}]
                      </span>
                      <span className="text-foreground/90 break-all leading-relaxed">{log.message}</span>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  testId,
  accent,
  highlight,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  testId: string;
  accent: "primary" | "secondary";
  highlight?: boolean;
}) {
  const colors =
    accent === "primary"
      ? "bg-primary/10 border-primary text-primary"
      : "bg-secondary/10 border-secondary text-secondary";

  return (
    <Card className="border-border bg-card rounded-none shadow-none">
      <CardContent className="p-4 space-y-2">
        <div className={`h-9 w-9 flex items-center justify-center border ${colors}`}>{icon}</div>
        <p className="text-xs text-muted-foreground uppercase tracking-wider">{label}</p>
        <p
          className={`font-bold font-mono tabular-nums ${highlight ? "text-2xl text-primary" : "text-xl text-foreground"}`}
          data-testid={testId}
        >
          {value}
        </p>
      </CardContent>
    </Card>
  );
}
