import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { socialApi, type FollowCounts } from "../services/socialApi";

// počty sledujících a sledovaných na vlastním profilu; vedou do přehledu přátel a sledujících
const OwnFollowCounts: React.FC = () => {
  const { token } = useAuth();
  const { plural } = useLanguage();
  const [counts, setCounts] = useState<FollowCounts | null>(null);

  useEffect(() => {
    let ignore = false;
    socialApi.followCounts(token).then((data) => { if (!ignore) setCounts(data); }).catch(() => { /* počty jsou doplněk */ });
    return () => { ignore = true; };
  }, [token]);

  if (!counts) return null;
  return (
    <p className="profile-follows">
      <Link to="/friends?tab=people&list=followers"><strong>{counts.followers}</strong> {plural("follows.followers", counts.followers)}</Link>
      <span aria-hidden> · </span>
      <Link to="/friends?tab=people&list=following"><strong>{counts.following}</strong> {plural("follows.following", counts.following)}</Link>
    </p>
  );
};

export default OwnFollowCounts;
