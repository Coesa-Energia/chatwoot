class Api::V1::Accounts::CoesaGuiaTokensController < Api::V1::Accounts::BaseController
  def show
    conversation = Current.account.conversations.find_by!(display_id: params.require(:conversation_id))
    return render json: { error: 'forbidden' }, status: :forbidden unless policy(conversation).show?

    response.set_header('Cache-Control', 'no-store')
    render json: Coesa::GuiaToken.issue(account_id: Current.account.id, user_id: Current.user.id, conversation_id: conversation.display_id)
  end
end
