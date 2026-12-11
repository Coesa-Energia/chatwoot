# COESA: botão de link do WhatsApp (mensagem interativa cta_url, da Meta). O WhatsApp aceita um botão de link por mensagem
# fora de template. Quem manda (a MarIA) põe em content_attributes.cta_url: texto (até 20 caracteres) e url (https).
# Faltando algum, com anexo ou sem texto, a mensagem segue o caminho de sempre.
module Whatsapp::Providers::CoesaCtaUrlMessage
  def send_message(phone_number, message)
    cta = coesa_cta_url(message)
    return super if cta.nil? || message.attachments.present? || message.content.blank?

    @message = message
    request_body = {
      messaging_product: 'whatsapp',
      context: whatsapp_reply_context(message),
      **recipient_params(phone_number),
      type: 'interactive',
      interactive: {
        type: 'cta_url',
        body: { text: message.outgoing_content },
        action: { name: 'cta_url', parameters: { display_text: cta[:texto].to_s[0, 20], url: cta[:url] } }
      }
    }
    deliver_message("#{phone_id_path}/messages", request_body, message)
  end

  private

  def coesa_cta_url(message)
    cta = (message.content_attributes || {}).with_indifferent_access[:cta_url]
    return unless cta.is_a?(Hash)

    cta = cta.with_indifferent_access
    cta if cta[:texto].present? && cta[:url].to_s.start_with?('https://')
  end
end
