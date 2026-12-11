# COESA: cartão de contato do WhatsApp (mensagem "contacts", da Meta), que o cliente toca para conversar. Quem manda (a MarIA)
# põe em content_attributes.contato: nome e telefone (com DDI, ex. +5531999995192). O content é o texto que aparece no Chatwoot
# e o que vai no lugar do cartão se faltar algo. Faltando nome ou telefone, ou com anexo, segue o caminho de sempre.
module Whatsapp::Providers::CoesaContatoMessage
  def send_message(phone_number, message)
    contato = coesa_contato(message)
    return super if contato.nil? || message.attachments.present?

    @message = message
    request_body = {
      messaging_product: 'whatsapp',
      context: whatsapp_reply_context(message),
      **recipient_params(phone_number),
      type: 'contacts',
      contacts: [contato]
    }
    deliver_message("#{phone_id_path}/messages", request_body, message)
  end

  private

  def coesa_contato(message)
    dados = (message.content_attributes || {}).with_indifferent_access[:contato]
    return unless dados.is_a?(Hash)

    nome = dados.with_indifferent_access[:nome].to_s.strip
    digitos = dados.with_indifferent_access[:telefone].to_s.gsub(/\D/, '')
    return if nome.blank? || digitos.length < 10

    { name: { formatted_name: nome, first_name: nome }, phones: [{ phone: "+#{digitos}", wa_id: digitos, type: 'WORK' }] }
  end
end
