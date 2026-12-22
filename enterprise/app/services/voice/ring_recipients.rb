# The agents a call rings: the assignee if the conversation has one who can still be
# assigned the inbox, otherwise everyone who could be, keeping only agents whose status is
# online, who take calls and who may open the conversation, as the web does. Socket
# presence is not consulted: a locked phone is offline on the socket and is exactly the
# device a ring push exists for.
class Voice::RingRecipients
  pattr_initialize [:inbox!, :conversation!]

  # `ring_members_only` in the channel's provider_config leaves out the administrators who are
  # not members of the inbox, and rings every member when the assignee cannot take the call.
  def self.members_only?(inbox)
    inbox.channel.try(:provider_config).to_h['ring_members_only'] == true
  end

  # The agents an inbox's calls may ring
  def self.eligible_agents(inbox)
    return inbox.members.to_a if members_only?(inbox)

    inbox.assignable_agents
  end

  def agents
    ringable = ringable_agents(candidates)
    return ringable if ringable.any? || !self.class.members_only?(inbox)

    ringable_agents(self.class.eligible_agents(inbox))
  end

  private

  def ringable_agents(users)
    online = AccountUser.where(account_id: inbox.account_id, user_id: users.map(&:id), availability: :online, accepts_calls: true)
                        .index_by(&:user_id)
    users.select { |user| online[user.id] && can_open_conversation?(user, online[user.id]) }
  end

  def candidates
    @candidates ||= begin
      assignable = self.class.eligible_agents(inbox)
      assignee = conversation.assignee
      assignee && assignable.include?(assignee) ? [assignee] : assignable
    end
  end

  def can_open_conversation?(user, account_user)
    ConversationPolicy.new({ user: user, account: inbox.account, account_user: account_user }, conversation).show?
  end
end
