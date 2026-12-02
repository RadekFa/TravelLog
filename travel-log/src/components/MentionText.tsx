import React from "react";
import { Link } from "react-router-dom";
import { splitMentions } from "../utils/mentions";

// text komentáře, ve kterém označení (@jméno) vedou na profil; neznámé @jméno zůstane obyčejným textem
const MentionText: React.FC<{ text: string; mentions?: { id: number; username: string }[] }> = ({ text, mentions }) => (
  <>
    {splitMentions(text, mentions ?? []).map((part, i) => part.userId
      ? <Link key={i} to={`/users/${part.userId}`} className="citem-mention">{part.text}</Link>
      : <React.Fragment key={i}>{part.text}</React.Fragment>)}
  </>
);

export default MentionText;
