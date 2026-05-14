import React, { useState, useEffect, useRef, useCallback } from "react";
import { 
  useGetBotStatus, 
  useGetBotLogs, 
  useStartBot, 
  useStopBot, 
  getGetBotStatusQueryKey,
  useHealthCheck
} from "@workspace/api-client-react";
import { useVolumeBotWs } from "@/hooks/use-volume-bot-ws";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Terminal, Activity, DollarSign, Power, Square, RadioTower, BarChart3, Clock } from "lucide-react";
import { BotStartInputPackage, type LogEntry } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";

const formatCurrency = (val: number) => {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);
};

export default function Dashboard() {
  const { toast } = useToast();
  
  const { data: statusData, refetch: refetchStatus } = useGetBotStatus({
    query: { refetchInterval: 2000, queryKey: getGetBotStatusQueryKey() }
  });
  
  const { data: logsData } = useGetBotLogs();
  const { data: health } = useHealthCheck();

  const startBot = useStartBot();
  const stopBot = useStopBot();

  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [selectedPackage, setSelectedPackage] = useState<BotStartInputPackage>(BotStartInputPackage.micro);
  
  const [liveVolume, setLiveVolume] = useState({
    wallVolume: 0,
    phaseVolume: 0,
    totalVolume: 0
  });

  const [isLiveRunning, setIsLiveRunning] = useState(false);

  useEffect(() => {
    if (logsData?.logs) {
      setLogs(logsData.logs);
    }
  }, [logsData]);

  useEffect(() => {
    if (statusData) {
      setIsLiveRunning(statusData.running);
      setLiveVolume({
        wallVolume: statusData.wallVolume,
        phaseVolume: statusData.phaseVolume,
        totalVolume: statusData.totalVolume
      });
    }
  }, [statusData]);

  const onLog = useCallback((log: any) => {
    setLogs(prev => [...prev, log].slice(-1000));
  }, []);

  const onVolume = useCallback((volume: any) => {
    setLiveVolume(volume);
  }, []);

  const onStatus = useCallback((running: boolean) => {
    setIsLiveRunning(running);
    if (!running) refetchStatus();
  }, [refetchStatus]);

  useVolumeBotWs({ onLog, onVolume, onStatus });

  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  const handleStart = () => {
    startBot.mutate({ data: { package: selectedPackage } }, {
      onSuccess: () => {
        toast({ title: "Command Sent", description: "Bot start initiated." });
      },
      onError: (err) => {
        toast({ title: "Error", description: "Failed to start bot.", variant: "destructive" });
      }
    });
  };

  const handleStop = () => {
    stopBot.mutate(undefined, {
      onSuccess: () => {
        toast({ title: "Command Sent", description: "Bot stop initiated." });
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to stop bot.", variant: "destructive" });
      }
    });
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-mono p-4 md:p-8 gap-6 max-w-7xl mx-auto">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-4 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 bg-primary/20 text-primary flex items-center justify-center border border-primary">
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
        
        <div className="flex items-center gap-4">
          {statusData?.network === 'devnet' ? (
            <Badge variant="outline" className="border-primary text-primary bg-primary/10 rounded-none px-3 py-1 font-mono uppercase">DEVNET</Badge>
          ) : statusData?.network === 'mainnet-beta' ? (
            <Badge variant="outline" className="border-destructive text-destructive bg-destructive/10 rounded-none px-3 py-1 font-mono uppercase">MAINNET-BETA</Badge>
          ) : (
            <Badge variant="outline" className="rounded-none font-mono">UNKNOWN NET</Badge>
          )}
          
          <div className="flex items-center gap-2 px-4 py-2 border border-border bg-card">
            <span className="text-sm text-muted-foreground">STATUS</span>
            {isLiveRunning ? (
              <span className="flex items-center gap-2 text-primary font-bold">
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-primary"></span>
                </span>
                RUNNING
              </span>
            ) : (
              <span className="flex items-center gap-2 text-destructive font-bold">
                <span className="h-3 w-3 rounded-full bg-destructive"></span>
                STOPPED
              </span>
            )}
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        <div className="lg:col-span-1 space-y-6">
          <Card className="border-border bg-card rounded-none shadow-none">
            <CardHeader className="border-b border-border pb-4">
              <CardTitle className="text-sm font-bold flex items-center gap-2 text-muted-foreground uppercase">
                <Power className="h-4 w-4" /> Controls
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              <div className="space-y-2">
                <label className="text-xs text-muted-foreground uppercase tracking-wider">Package</label>
                <Select value={selectedPackage} onValueChange={(val) => setSelectedPackage(val as BotStartInputPackage)} disabled={isLiveRunning}>
                  <SelectTrigger className="w-full rounded-none border-border bg-background focus:ring-primary focus:border-primary font-mono" data-testid="select-package">
                    <SelectValue placeholder="Select package" />
                  </SelectTrigger>
                  <SelectContent className="rounded-none border-border bg-popover font-mono">
                    <SelectItem value={BotStartInputPackage.micro}>Micro</SelectItem>
                    <SelectItem value={BotStartInputPackage.pump}>Pump</SelectItem>
                    <SelectItem value={BotStartInputPackage.trending}>Trending</SelectItem>
                    <SelectItem value={BotStartInputPackage.moon}>Moon</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-4">
                <Button 
                  onClick={handleStart} 
                  disabled={isLiveRunning || startBot.isPending}
                  className="rounded-none bg-primary text-primary-foreground hover:bg-primary/90 font-bold uppercase tracking-wider"
                  data-testid="button-start"
                >
                  <Power className="mr-2 h-4 w-4" /> Start
                </Button>
                <Button 
                  onClick={handleStop} 
                  disabled={!isLiveRunning || stopBot.isPending}
                  variant="destructive"
                  className="rounded-none font-bold uppercase tracking-wider"
                  data-testid="button-stop"
                >
                  <Square className="mr-2 h-4 w-4" /> Stop
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card className="border-border bg-card rounded-none shadow-none">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="h-12 w-12 bg-secondary/10 border border-secondary text-secondary flex items-center justify-center shrink-0">
                  <BarChart3 className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">Wall Volume</p>
                  <p className="text-2xl font-bold text-foreground font-mono" data-testid="text-wall-volume">
                    {formatCurrency(liveVolume.wallVolume)}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="border-border bg-card rounded-none shadow-none">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="h-12 w-12 bg-secondary/10 border border-secondary text-secondary flex items-center justify-center shrink-0">
                  <Activity className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">Phase Volume</p>
                  <p className="text-2xl font-bold text-foreground font-mono" data-testid="text-phase-volume">
                    {formatCurrency(liveVolume.phaseVolume)}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="border-border bg-card rounded-none shadow-none">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="h-12 w-12 bg-primary/10 border border-primary text-primary flex items-center justify-center shrink-0">
                  <DollarSign className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs text-primary font-bold uppercase tracking-wider">Total Volume</p>
                  <p className="text-3xl font-bold text-primary font-mono drop-shadow-[0_0_8px_rgba(var(--primary),0.5)]" data-testid="text-total-volume">
                    {formatCurrency(liveVolume.totalVolume)}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="lg:col-span-2 flex flex-col h-[600px] lg:h-auto">
          <Card className="border-border bg-card rounded-none shadow-none flex-1 flex flex-col">
            <CardHeader className="border-b border-border py-3 px-4 bg-background">
              <div className="flex justify-between items-center">
                <CardTitle className="text-sm font-bold flex items-center gap-2 text-muted-foreground uppercase">
                  <Terminal className="h-4 w-4" /> Live Terminal
                </CardTitle>
                <div className="flex gap-2">
                  <span className="h-3 w-3 bg-muted rounded-full"></span>
                  <span className="h-3 w-3 bg-muted rounded-full"></span>
                  <span className="h-3 w-3 bg-muted rounded-full"></span>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0 flex-1 relative bg-black">
              <div 
                ref={scrollRef}
                className="absolute inset-0 overflow-y-auto p-4 space-y-1 font-mono text-sm"
              >
                {logs.length === 0 ? (
                  <div className="text-muted-foreground italic">Waiting for connection...</div>
                ) : (
                  logs.map((log, i) => (
                    <div key={i} className="flex gap-4 hover:bg-white/5 px-2 -mx-2">
                      <span className="text-muted-foreground shrink-0 w-24">
                        {new Date(log.timestamp).toLocaleTimeString('en-US', { hour12: false })}
                      </span>
                      <span className={`shrink-0 w-16 uppercase ${
                        log.level === 'error' ? 'text-destructive' : 
                        log.level === 'warn' ? 'text-yellow-500' : 
                        'text-primary'
                      }`}>
                        [{log.level}]
                      </span>
                      <span className="text-foreground break-all">{log.message}</span>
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
