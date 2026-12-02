import React from 'react';
import { CheckCircle2, Clock, Gift, Trophy, Zap } from 'lucide-react';
import { KasmaPointsLog, KasmaPointsReward } from '../../types';

interface TierInfo {
  nameEn: string;
  perksEn: string;
  perksAm: string;
  nextTierPts: number;
  progressPct: number;
}

interface UserPointsTabProps {
  language: 'en' | 'am';
  kasmaPoints: number;
  hasCheckedInToday: boolean;
  onDailyCheckIn: () => void;
  tierInfo: TierInfo;
  rewards: KasmaPointsReward[];
  onRedeem: (reward: KasmaPointsReward) => void;
  pointsLogs: KasmaPointsLog[];
}

export const UserPointsTab: React.FC<UserPointsTabProps> = ({
  language,
  kasmaPoints,
  hasCheckedInToday,
  onDailyCheckIn,
  tierInfo,
  rewards,
  onRedeem,
  pointsLogs,
}) => {
  return (
    <div className="space-y-5 animate-in fade-in duration-150">
      <div className="p-4 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent rounded-2xl border border-amber-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-amber-500/20 text-amber-600 dark:text-amber-400 rounded-xl border border-amber-500/30">
            <Gift className="w-5 h-5" />
          </div>
          <div className="space-y-0.5">
            <h4 className="text-xs font-bold text-gray-950 dark:text-white flex items-center gap-1.5">
              <span>{language === 'en' ? 'Daily Check-In Reward' : 'የዕለታዊ መግቢያ ጉርሻ'}</span>
              <span className="text-[10px] font-mono font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.2 rounded">+50 PTS</span>
            </h4>
            <p className="text-[11px] text-gray-500 dark:text-slate-400 font-medium">
              {language === 'en' ? 'Claim +50 Kasma Points every 24 hours just for opening the store!' : 'በየቀኑ መተግበሪያውን በመክፈት +50 ነጥብ ያግኙ!'}
            </p>
          </div>
        </div>

        <button
          onClick={onDailyCheckIn}
          disabled={hasCheckedInToday}
          className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
            hasCheckedInToday
              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 cursor-not-allowed'
              : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-xs active:scale-98'
          }`}
        >
          {hasCheckedInToday ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{language === 'en' ? 'Claimed Today (+50 PTS)' : 'ተወስዷል'}</span>
            </>
          ) : (
            <>
              <Zap className="w-3.5 h-3.5 text-slate-950 fill-current" />
              <span>{language === 'en' ? 'Claim +50 Points' : '+50 ነጥብ ውሰድ'}</span>
            </>
          )}
        </button>
      </div>

      <div className="p-4 bg-gray-50 dark:bg-[#142038]/60 rounded-2xl border border-gray-200 dark:border-slate-800/90 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-amber-500" />
            <span>{language === 'en' ? 'Tier Progression:' : 'የደረጃ እድገት:'} {tierInfo.nameEn}</span>
          </span>
          {tierInfo.nextTierPts > 0 ? (
            <span className="font-mono text-[11px] font-bold text-[#0052FF]">
              {tierInfo.nextTierPts} PTS Needed ({tierInfo.progressPct}%)
            </span>
          ) : (
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">Max Tier Reached</span>
          )}
        </div>

        <div className="w-full bg-gray-200 dark:bg-[#1E2D4A] h-2.5 rounded-full overflow-hidden">
          <div
            className="bg-gradient-to-r from-amber-500 to-emerald-500 h-full rounded-full transition-all duration-300"
            style={{ width: `${Math.max(5, tierInfo.progressPct)}%` }}
          />
        </div>

        <p className="text-[11px] text-gray-500 dark:text-slate-400 font-medium">
          <strong>Current Perks:</strong> {language === 'en' ? tierInfo.perksEn : tierInfo.perksAm}
        </p>
      </div>

      <div className="space-y-3">
        <h4 className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
          <Gift className="w-4 h-4 text-[#0052FF]" />
          <span>{language === 'en' ? 'Redeem Points for Vouchers' : 'ነጥቦችን ወደ ቅናሽ ኩፖን ይለውጡ'}</span>
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {rewards.map((rw) => {
            const canAfford = kasmaPoints >= rw.pointsCost;
            return (
              <div
                key={rw.id}
                className={`p-3.5 bg-white dark:bg-[#142038] rounded-xl border transition-all flex items-center justify-between gap-3 shadow-2xs ${
                  canAfford
                    ? 'border-amber-300 dark:border-amber-800/60'
                    : 'border-gray-200 dark:border-slate-800/90 opacity-70'
                }`}
              >
                <div className="space-y-0.5">
                  <span className="text-[11px] font-mono font-bold uppercase px-2 py-0.2 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                    {rw.pointsCost} PTS
                  </span>
                  <h5 className="font-bold text-xs text-gray-900 dark:text-white">{rw.titleEn}</h5>
                  <p className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    {rw.type === 'FREE_SHIPPING' ? 'FREE EXPRESS SHIPPING' : `-${rw.discountValue} ETB DISCOUNT`}
                  </p>
                </div>

                <button
                  onClick={() => onRedeem(rw)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 ${
                    canAfford
                      ? 'bg-[#0052FF] hover:bg-[#003ecf] text-white shadow-2xs'
                      : 'bg-gray-100 dark:bg-[#16223A] text-gray-400 cursor-not-allowed'
                  }`}
                >
                  {canAfford ? (language === 'en' ? 'Redeem' : 'ውሰድ') : (language === 'en' ? 'Need PTS' : 'ነጥብ የለም')}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="p-4 bg-gray-50 dark:bg-[#142038]/60 rounded-2xl border border-gray-200 dark:border-slate-800/90 space-y-2.5">
        <h4 className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-gray-400" />
          <span>{language === 'en' ? 'Points Log' : 'የነጥቦች ታሪክ'}</span>
        </h4>

        <div className="divide-y divide-gray-200 dark:divide-slate-800/90">
          {pointsLogs.length === 0 ? (
            <p className="py-2 text-xs text-gray-400 text-center font-medium">No recent point activity</p>
          ) : (
            pointsLogs.slice(0, 5).map((log) => (
              <div key={log.id} className="py-2 flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold text-gray-900 dark:text-slate-100">{log.titleEn}</p>
                  <p className="text-[10px] text-gray-400 font-mono">{new Date(log.timestamp).toLocaleDateString()}</p>
                </div>
                <span className={`font-mono font-bold ${log.points > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                  {log.points > 0 ? `+${log.points}` : log.points} PTS
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
