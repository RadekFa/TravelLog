import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Coins } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { REWARDS_CHANGED, rewardsApi } from "../services/rewardsApi";

const POLL_MS = 60_000;

// štítek se stavem mílí vedle zvonečku; tečka = dnes je co vyzvednout (denní odměna, točení, úkol)
const MilesChip: React.FC = () => {
  const { token } = useAuth();
  const { t, lang } = useLanguage();
  const [state, setState] = useState<{ balance: number; claimable: boolean } | null>(null);

  useEffect(() => {
    if (!token) return;
    let ignore = false;
    const refresh = () => rewardsApi.overview(token)
      .then((data) => { if (!ignore) setState({ balance: data.balance, claimable: data.claimable }); })
      .catch(() => { /* zkusí se znovu při dalším obnovení */ });
    refresh();
    const timer = window.setInterval(refresh, POLL_MS);
    window.addEventListener("focus", refresh);
    window.addEventListener(REWARDS_CHANGED, refresh);
    return () => {
      ignore = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener(REWARDS_CHANGED, refresh);
    };
  }, [token]);

  if (!state) return null;
  return (
    <Link to="/rewards" className="miles-chip"
          aria-label={state.claimable ? t("rewards.chip_claimable", { count: state.balance }) : t("rewards.chip", { count: state.balance })}>
      <Coins size={17} aria-hidden />
      <span>{state.balance.toLocaleString(lang)}</span>
      {state.claimable && <span className="miles-dot" aria-hidden />}
    </Link>
  );
};

export default MilesChip;
