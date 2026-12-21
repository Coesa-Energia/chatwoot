class Api::V1::Accounts::CoesaGuiaTokensController < Api::V1::Accounts::BaseController
  def show
    conversation = Current.account.conversations.find_by!(display_id: params.require(:conversation_id))
    return render json: { error: 'forbidden' }, status: :forbidden unless policy(conversation).show?

    response.set_header('Cache-Control', 'no-store')
    render json: Coesa::GuiaToken.issue(account_id: Current.account.id, user_id: Current.user.id, conversation_id: conversation.display_id)
  end

  def verificar
    return render json: { error: 'forbidden' }, status: :forbidden unless Current.account_user.administrator?

    claims = Coesa::GuiaToken.verify(params[:token], account_id: Current.account.id, conversation_id: params[:conversation_id].to_i)
    return render json: { ok: false }, status: :unauthorized unless claims

    response.set_header('Cache-Control', 'no-store')
    render json: { ok: true, user_id: claims['user_id'], conversation_id: claims['conversation_id'], exp: claims['exp'] }
  end
end
