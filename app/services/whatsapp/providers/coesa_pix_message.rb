# COESA: PIX copia e cola com o botão "Copiar código Pix" do WhatsApp (mensagem order_details com pix_dynamic_code, da Meta).
# Quem manda (a MarIA) põe em content_attributes.pix: codigo, centavos, recebedor, chave, tipo_chave e, se quiser, referencia e
# descricao. Faltando algum, a mensagem segue o caminho de sempre (texto).
module Whatsapp::Providers::CoesaPixMessage
  CAMPOS = %w[codigo centavos recebedor chave tipo_chave].freeze

  def send_message(phone_number, message)
    pix = coesa_pix(message)
    return super if pix.nil? || message.attachments.present?

    @message = message
    request_body = {
      messaging_product: 'whatsapp',
      **recipient_params(phone_number),
      type: 'interactive',
      interactive: {
        type: 'order_details',
        body: { text: message.content.presence || 'PIX copia e cola' },
        action: { name: 'review_and_pay', parameters: coesa_pix_pedido(pix, message) }
      }
    }
    deliver_message("#{phone_id_path}/messages", request_body, message)
  end

  private

  def coesa_pix(message)
    pix = (message.content_attributes || {}).with_indifferent_access[:pix]
    return unless pix.is_a?(Hash)

    pix = pix.with_indifferent_access
    pix if pix.values_at(*CAMPOS).all?(&:present?)
  end

  def coesa_pix_pedido(pix, message)
    # reference_id: até 60 caracteres, só letras, números, _ - e ponto.
    referencia = (pix[:referencia].presence || "coesa-#{message.id}").to_s.gsub(/[^A-Za-z0-9_.-]/, '-')[0, 60]
    valor = { value: pix[:centavos].to_i, offset: 100 }
    item = { retailer_id: referencia, name: (pix[:descricao].presence || 'Fatura').to_s[0, 60], amount: valor, quantity: 1 }
    {
      reference_id: referencia, type: 'digital-goods', payment_type: 'br', currency: 'BRL', total_amount: valor,
      order: { status: 'pending', items: [item], subtotal: valor },
      payment_settings: [{
        type: 'pix_dynamic_code',
        pix_dynamic_code: { code: pix[:codigo], merchant_name: pix[:recebedor], key: pix[:chave], key_type: pix[:tipo_chave] }
      }]
    }
  end
end
