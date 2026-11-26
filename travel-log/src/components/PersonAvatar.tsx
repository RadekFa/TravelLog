import React from "react";
import type { Person } from "../services/socialApi";
import { API_URL } from "../config/api";
import { initialsAvatar } from "../utils/avatar";

// avatar jiného cestovatele: profilová fotka, nebo iniciály (když fotku nemá nebo ji soukromí skrývá)
const PersonAvatar: React.FC<{ person: Person; size?: number; className?: string }> = ({ person, size = 48, className }) => (
  <img
    src={person.avatarUrl ? `${API_URL}${person.avatarUrl}` : initialsAvatar(person.fullName || person.username)}
    alt=""
    width={size}
    height={size}
    className={className}
    style={{ borderRadius: "50%", objectFit: "cover", flexShrink: 0 }}
  />
);

export default PersonAvatar;
