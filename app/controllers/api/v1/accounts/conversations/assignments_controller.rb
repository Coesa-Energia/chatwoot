class Api::V1::Accounts::Conversations::AssignmentsController < Api::V1::Accounts::Conversations::BaseController
  # assigns agent/team to a conversation
  def create
    if params.key?(:assignee_id) || agent_bot_assignment?
      set_agent
    elsif params.key?(:team_id)
      set_team
    else
      render json: nil
    end
  end

  private

  def set_agent
    new_assignee_id = params[:assignee_type].to_s == 'AgentBot' ? nil : params[:assignee_id]
    ensure_owner_keeps_conversation!([@conversation], new_assignee_id)
    release_own_participation_on_handoff(new_assignee_id)
    resource = Conversations::AssignmentService.new(
      conversation: @conversation,
      assignee_id: params[:assignee_id],
      assignee_type: params[:assignee_type]
    ).perform

    render_agent(resource)
  end

  # Coesa: quem só vê as próprias conversas e passa a conversa adiante deixa de ser participante dela
  # antes da troca: perde o acesso (como a tela avisa) e não recebe mais os eventos em tempo real dela.
  def release_own_participation_on_handoff(new_assignee_id)
    return unless Current.user && @conversation.assignee_id == Current.user.id
    return if new_assignee_id.to_s == Current.user.id.to_s
    return unless sees_only_own_conversations?(@conversation.inbox_id)

    @conversation.conversation_participants.where(user_id: Current.user.id).destroy_all
  end

  def render_agent(resource)
    case resource
    when User
      render partial: 'api/v1/models/agent', formats: [:json], locals: { resource: resource }
    when AgentBot
      render partial: 'api/v1/models/agent_bot_slim', formats: [:json], locals: { resource: resource }
    else
      render json: nil
    end
  end

  def set_team
    team_id = params[:team_id].to_i
    @team = team_id.positive? ? Current.account.teams.find(team_id) : nil
    @conversation.with_lock do
      @conversation.update!(team: @team)
    end
    render json: @team
  end

  def agent_bot_assignment?
    params[:assignee_type].to_s == 'AgentBot'
  end
end

Api::V1::Accounts::Conversations::AssignmentsController.prepend_mod_with(
  'Api::V1::Accounts::Conversations::AssignmentsController'
)
