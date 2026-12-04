import React from 'react';
import type { Conversation } from '../../services/messagesApi';
import PersonAvatar from '../PersonAvatar';

// avatar konverzace: u osobní druhý účastník, u skupiny dva členové přes sebe
const ChatAvatar: React.FC<{ conversation: Conversation; size?: number }> = ({ conversation, size = 48 }) => {
  const people = conversation.members.map((member) => member.person);
  if (conversation.type === 'DIRECT' || people.length < 2) {
    return people[0]
      ? <PersonAvatar person={people[0]} size={size} />
      : <span className="chat-avatar-empty" style={{ width: size, height: size }} aria-hidden />;
  }
  const small = Math.round(size * 0.7);
  return (
    <span className="chat-avatar-group" style={{ width: size, height: size }} aria-hidden>
      <PersonAvatar person={people[1]} size={small} />
      <PersonAvatar person={people[0]} size={small} />
    </span>
  );
};

export default ChatAvatar;
