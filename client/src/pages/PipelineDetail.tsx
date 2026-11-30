import { Shell } from "@/components/layout/Shell";
import { usePipeline, usePipelineBoxes, usePipelines } from "@/hooks/use-pipelines";
import { useRoute } from "wouter";
import { BoxList } from "@/components/pipelines/BoxList";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { ChevronLeft, Filter, Search, Download, Ticket } from "lucide-react";
import { Link } from "wouter";
import { Input } from "@/components/ui/input";
import { useState, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { format } from "date-fns";
import { useTicketSummary, type PretixOrg } from "@/hooks/use-pretix";

function CountryFlag({ country }: { country: "BE" | "NL" }) {
  if (country === "BE") {
    return (
      <div className="flex w-6 h-5 rounded-sm overflow-hidden shadow-sm border border-border/50" title="Belgium">
        <div className="w-1/3 bg-black" />
        <div className="w-1/3 bg-yellow-400" />
        <div className="w-1/3 bg-red-600" />
      </div>
    );
  }
  return (
    <div className="flex flex-col w-6 h-5 rounded-sm overflow-hidden shadow-sm border border-border/50" title="Netherlands">
      <div className="h-1/3 bg-red-600" />
      <div className="h-1/3 bg-white" />
      <div className="h-1/3 bg-blue-700" />
    </div>
  );
}

export default function PipelineDetail() {
  const [match, params] = useRoute("/pipelines/:key");
  const key = match ? params.key : null;
  const { data: pipeline, isLoading: isPipelineLoading } = usePipeline(key);
  const { data: boxes, isLoading: isBoxesLoading } = usePipelineBoxes(key);
  const { data: allPipelines, isLoading: isPipelinesLoading } = usePipelines();
  
  const pretixOrg: PretixOrg = pipeline?.name?.includes(" NL") ? "nl" : "be";
  const { data: ticketSummary } = useTicketSummary(pretixOrg);
  const [search, setSearch] = useState("");

  const pipelineYear = Number(pipeline?.name?.match(/^Partners (\d{4}) /)?.[1]);
  const comparisonYear = Number.isFinite(pipelineYear) ? pipelineYear - 1 : null;
  const countryCode = pipeline?.name?.match(/^Partners \d{4} (\w+)$/)?.[1] || null;

  const comparisonPipelineKey = useMemo(() => {
    if (!allPipelines || !pipeline) return null;
    if (!comparisonYear || !countryCode) return null;
    const comparisonPipeline = allPipelines.find(p => p.name === `Partners ${comparisonYear} ${countryCode}`);
    return comparisonPipeline?.key || null;
  }, [allPipelines, pipeline, comparisonYear, countryCode]);

  const { data: comparisonBoxes } = usePipelineBoxes(comparisonPipelineKey);

  const isBe2027Pipeline = pipeline?.name === "Partners 2027 BE";
  const revenue2025Key = useMemo(() => (
    isBe2027Pipeline
      ? allPipelines?.find(p => p.name === "Partners 2025 BE")?.key || null
      : null
  ), [allPipelines, isBe2027Pipeline]);
  const revenue2026Key = useMemo(() => (
    isBe2027Pipeline
      ? allPipelines?.find(p => p.name === "Partners 2026 BE")?.key || null
      : null
  ), [allPipelines, isBe2027Pipeline]);
  const { data: revenue2025Boxes, isLoading: isRevenue2025Loading } = usePipelineBoxes(revenue2025Key);
  const { data: revenue2026Boxes, isLoading: isRevenue2026Loading } = usePipelineBoxes(revenue2026Key);

  const getPartnershipCardColor = (partnership: string): string => {
    switch (partnership) {
      case "Ultimate":
        return "bg-amber-950/20 border border-amber-600/30";
      case "Platinum":
        return "bg-slate-600/10 border border-slate-400/30";
      case "Gold":
        return "bg-yellow-600/10 border border-yellow-500/30";
      case "Silver":
        return "bg-gray-400/10 border border-gray-400/30";
      default:
        return "bg-muted/40";
    }
  };

  if (isPipelineLoading || isBoxesLoading || isPipelinesLoading) {
    return (
      <Shell>
        <LoadingSpinner />
      </Shell>
    );
  }

  if (!pipeline) {
    return (
      <Shell>
        <div className="text-center py-20">
          <h2 className="text-2xl font-bold">Pipeline not found</h2>
          <Link href="/" className="text-primary hover:underline mt-4 inline-block">Return Home</Link>
        </div>
      </Shell>
    );
  }

  const filteredBoxes = boxes?.filter(box => 
    box.name.toLowerCase().includes(search.toLowerCase()) || 
    (box.notes && box.notes.toLowerCase().includes(search.toLowerCase()))
  ) || [];

  const getPartnershipValue = (box: any): string | null => {
    if (box.fields?.["1001_resolved"]) {
      return box.fields["1001_resolved"];
    }
    if (box.fields?.["1001"]) {
      const val = box.fields["1001"];
      if (typeof val === "string") {
        const fieldMap: Record<string, string> = {
          "9001": "Ultimate",
          "9002": "Platinum", 
          "9003": "Gold",
          "9004": "Silver"
        };
        if (fieldMap[val]) return fieldMap[val];
      }
    }
    return null;
  };

  const getPrice = (box: any): number | null => {
    const priceField = box.fields?.["1003"];
    if (priceField && typeof priceField === "object" && priceField.calculationValue) {
      return priceField.calculationValue;
    }
    return null;
  };

  // Calculate confirmed partnerships stats
  const confirmedStats: Record<string, { count: number; total: number; lastAdded?: { name: string; timestamp: number } }> = {};
  let totalConfirmedRevenue = 0;

  filteredBoxes.forEach((box: any) => {
    const partnership = getPartnershipValue(box);
    if (partnership) {
      if (!confirmedStats[partnership]) {
        confirmedStats[partnership] = { count: 0, total: 0 };
      }
      confirmedStats[partnership].count += 1;
      const price = getPrice(box);
      if (price) {
        confirmedStats[partnership].total += price;
      }
      
      // Track last added partner (use lastUpdatedTimestamp as it reflects when box moved to current stage)
      const boxTimestamp = box.lastUpdatedTimestamp || box.creationTimestamp || 0;
      if (!confirmedStats[partnership].lastAdded || boxTimestamp > confirmedStats[partnership].lastAdded.timestamp) {
        confirmedStats[partnership].lastAdded = {
          name: box.name,
          timestamp: boxTimestamp
        };
      }
    }
  });

  const getConfirmedRevenue = (yearBoxes: any[] | undefined): number => (
    yearBoxes?.reduce((total, box) => (
      getPartnershipValue(box) ? total + (getPrice(box) || 0) : total
    ), 0) || 0
  );
  totalConfirmedRevenue = getConfirmedRevenue(boxes);

  // Partnership comparisons use only the immediately preceding year's pipeline.
  const prevYearStats: Record<string, { count: number; total: number }> = {};
  if (comparisonBoxes && comparisonBoxes.length > 0) {
    comparisonBoxes.forEach((box: any) => {
      const partnership = getPartnershipValue(box);
      if (partnership) {
        if (!prevYearStats[partnership]) {
          prevYearStats[partnership] = { count: 0, total: 0 };
        }
        prevYearStats[partnership].count += 1;
        const price = getPrice(box);
        if (price) {
          prevYearStats[partnership].total += price;
        }
      }
    });
  }
  const partnerCounts2025: Record<string, number> = {};
  if (isBe2027Pipeline && revenue2025Boxes) {
    revenue2025Boxes.forEach((box: any) => {
      const partnership = getPartnershipValue(box);
      if (partnership) {
        partnerCounts2025[partnership] = (partnerCounts2025[partnership] || 0) + 1;
      }
    });
  }
  const total2025Revenue = getConfirmedRevenue(revenue2025Boxes);
  const total2026Revenue = getConfirmedRevenue(revenue2026Boxes);
  const revenueChange2026 = total2026Revenue - total2025Revenue;
  const revenueChange2027 = totalConfirmedRevenue - total2026Revenue;

  const formatEuro = (value: number): string => {
    return new Intl.NumberFormat('de-DE', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value);
  };

  const formatSignedEuro = (value: number): string => {
    const sign = value > 0 ? "+" : value < 0 ? "−" : "";
    return `${sign}${formatEuro(Math.abs(value))}`;
  };

  const getDifferenceColor = (value: number): string => (
    value > 0 ? "text-green-600 dark:text-green-400"
      : value < 0 ? "text-red-600 dark:text-red-400"
        : "text-primary/70"
  );

  return (
    <Shell>
      <div className="flex flex-col gap-6">
        {/* Header Navigation */}
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors w-fit">
          <ChevronLeft className="w-4 h-4" />
          Back to Dashboard
        </Link>

        {/* Pipeline Info Header */}
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              {pipeline.name?.includes(" BE") && <CountryFlag country="BE" />}
              {pipeline.name?.includes(" NL") && <CountryFlag country="NL" />}
              <h1 className="text-3xl font-bold tracking-tight text-foreground" data-testid="text-pipeline-title">{pipeline.name}</h1>
            </div>
            <p className="text-muted-foreground max-w-2xl">
              Manage your deals and compare partnership results with {comparisonYear ?? "the previous year"}.
            </p>
          </div>
          <Button 
            variant="outline" 
            className="gap-2 shrink-0"
            onClick={() => {
              window.location.href = `/api/pipelines/${key}/export-contacts`;
            }}
            data-testid="button-export-contacts"
          >
            <Download className="w-4 h-4" />
            Export Partner Contacts
          </Button>
        </div>

        {/* Partnership Stats Cards */}
        <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {["Ultimate", "Platinum", "Gold", "Silver"].map((partnership) => {
                const stats = confirmedStats[partnership] || { count: 0, total: 0 };
                const prevStats = prevYearStats[partnership];

                const countDiff = prevStats ? stats.count - prevStats.count : 0;
                const revenueDiff = prevStats ? stats.total - prevStats.total : 0;

                return (
                  <Card key={partnership} className={`p-3 ${getPartnershipCardColor(partnership)}`}>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="text-sm font-semibold text-foreground">{partnership.toUpperCase()}</div>
                      <div className="shrink-0 text-right">
                        <div className="text-3xl leading-none font-bold text-foreground">{stats.count}</div>
                        <div className="mt-1 text-[10px] text-muted-foreground">partners</div>
                      </div>
                    </div>

                    {/* Partner Count Comparisons */}
                    <div className="mb-2 space-y-0.5">
                      {prevStats && (
                        <div className="text-xs text-muted-foreground/70 mt-0.5">
                          {comparisonYear}: {prevStats.count} {countDiff !== 0 && (
                            <span className={countDiff > 0 ? 'text-green-600' : 'text-red-600'}>
                              {countDiff > 0 ? '+' : ''}{countDiff}
                            </span>
                          )}
                        </div>
                      )}
                      {isBe2027Pipeline && (
                        <div className="text-xs text-muted-foreground/70 mt-0.5">
                          2025: {isRevenue2025Loading ? "…" : (partnerCounts2025[partnership] || 0)}
                        </div>
                      )}
                    </div>
                    
                    {/* Revenue */}
                    <div className="text-xs text-muted-foreground">
                      <div>{formatEuro(stats.total)}</div>
                      {prevStats && (
                        <div className="text-xs text-muted-foreground/70 mt-0.5">
                          {comparisonYear}: {formatEuro(prevStats.total)} {revenueDiff !== 0 && (
                            <span className={revenueDiff > 0 ? 'text-green-600' : 'text-red-600'}>
                              {revenueDiff > 0 ? '+' : ''}{formatEuro(revenueDiff)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    
                    {/* Last Updated Partner */}
                    {stats.lastAdded && (
                      <div className="text-xs text-muted-foreground mt-2 pt-2 border-t border-border/30">
                        <div className="truncate" title={stats.lastAdded.name}>
                          Last updated: {stats.lastAdded.name}
                        </div>
                        {stats.lastAdded.timestamp > 0 && (
                          <div className="text-muted-foreground/70">
                            {format(stats.lastAdded.timestamp, "MMM d, yyyy")}
                          </div>
                        )}
                      </div>
                    )}
                  </Card>
                );
              })}
              <Card className="p-3 bg-primary/10 border border-primary/20">
                <div className="text-xs font-medium text-primary mb-2">Total Revenue</div>
                {isBe2027Pipeline ? (
                  <div className="space-y-1 text-xs text-primary/80">
                    <div className="flex justify-between gap-2">
                      <span>2025</span>
                      <span>{isRevenue2025Loading ? "…" : formatEuro(total2025Revenue)}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span>2026</span>
                      <span>{isRevenue2026Loading ? "…" : formatEuro(total2026Revenue)}</span>
                    </div>
                    {!isRevenue2025Loading && !isRevenue2026Loading && (
                      <div className="flex justify-between gap-2 text-[10px] text-primary/60">
                        <span>Diff. t.o.v. 2025</span>
                        <span className={getDifferenceColor(revenueChange2026)}>
                          {formatSignedEuro(revenueChange2026)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between gap-2 border-t border-primary/20 pt-1 font-bold text-primary">
                      <span>2027</span>
                      <span>{formatEuro(totalConfirmedRevenue)}</span>
                    </div>
                    {!isRevenue2026Loading && (
                      <div className="flex justify-between gap-2 text-[10px] text-primary/60">
                        <span>Diff. t.o.v. 2026</span>
                        <span className={getDifferenceColor(revenueChange2027)}>
                          {formatSignedEuro(revenueChange2027)}
                        </span>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="text-lg font-bold text-primary">{formatEuro(totalConfirmedRevenue)}</div>
                    {comparisonYear && prevYearStats && Object.keys(prevYearStats).length > 0 && (
                  <div className="text-xs text-primary/70 mt-1">
                        {comparisonYear}: {formatEuro(getConfirmedRevenue(comparisonBoxes))}
                  </div>
                    )}
                  </>
                )}
              </Card>
            </div>

            {ticketSummary && (
              <Card className="p-4 border border-border/50" data-testid="card-ticket-summary">
                <div className="flex items-center gap-2 mb-3">
                  <Ticket className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm font-semibold text-foreground">Partner Ticket Summary</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <div className="text-xs text-muted-foreground mb-1">Free Conference Tickets</div>
                    <div className="text-lg font-bold text-foreground" data-testid="text-free-conference-tickets">
                      {ticketSummary.freeConference.claimed}
                      <span className="text-sm text-muted-foreground font-normal"> / {ticketSummary.freeConference.total}</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground mb-1">Partner Tickets</div>
                    <div className="text-lg font-bold text-foreground" data-testid="text-partner-tickets">
                      {ticketSummary.partner.claimed}
                      <span className="text-sm text-muted-foreground font-normal"> / {ticketSummary.partner.total}</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground mb-1">Extra Paid Tickets</div>
                    <div className="text-lg font-bold text-foreground" data-testid="text-paid-tickets">
                      {ticketSummary.paid.claimed}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground mb-1">Extra Ticket Revenue</div>
                    <div className="text-lg font-bold text-foreground" data-testid="text-ticket-revenue">
                      <span className={ticketSummary.paidRevenue > 0 ? "text-green-600 dark:text-green-400" : ""}>
                        {formatEuro(ticketSummary.paidRevenue)}
                      </span>
                      <span className="text-xs text-muted-foreground font-normal ml-1">excl. VAT</span>
                    </div>
                  </div>
                </div>
              </Card>
            )}

            <Separator className="my-4" />
        </>

        {/* Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input 
              placeholder="Search boxes..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 bg-background"
            />
          </div>
          <Button variant="outline" className="gap-2 shrink-0">
            <Filter className="w-4 h-4" />
            Filter
          </Button>
        </div>

        {/* Content */}
        <div className="mt-2">
          <h2 className="text-lg font-semibold mb-4">Partnership Sections</h2>
          <BoxList boxes={filteredBoxes} pipeline={pipeline} prevYearStats={prevYearStats} />
        </div>
      </div>
    </Shell>
  );
}
