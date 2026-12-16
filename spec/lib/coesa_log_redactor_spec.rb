require 'rails_helper'

RSpec.describe CoesaLogRedactor do
  let(:phone) { '5531999990000' }
  let(:token) { 'token-ficticio-abc123' }
  let(:url) { "https://exemplo.invalid/webhooks/chatwoot-relay/#{token}" }

  it 'masks the relay credential and phone numbers in free text' do
    text = described_class.scrub("falha em #{url} para +#{phone}")

    expect(text).to eq('falha em https://exemplo.invalid/webhooks/chatwoot-relay/[redacted] para ***0000')
  end

  it 'filters phone, content and contacts but keeps diagnostic fields' do
    params = {
      'phone_number' => "+#{phone}", 'content' => 'texto ficticio', 'contacts' => [{ 'wa_id' => phone }],
      'messages' => [{ 'from' => phone }], 'url' => url.dup, 'content_type' => 'text', 'phone_number_id' => '123',
      'statuses' => [{ 'status' => 'failed', 'recipient_id' => phone }]
    }
    output = ActiveSupport::ParameterFilter.new(Rails.application.config.filter_parameters).filter(params).to_s

    expect(output).not_to include(phone, token, 'texto ficticio')
    expect(output).to include('text', '123', 'failed', 'chatwoot-relay/[redacted]')
  end

  it 'logs a failed job without its arguments' do
    output = StringIO.new
    config = instance_double(Sidekiq::Config, logger: Logger.new(output))
    allow(config).to receive(:[]).with(:backtrace_cleaner).and_return(->(lines) { lines })
    job = { 'class' => 'Wrapper', 'wrapped' => 'WebhookJob', 'jid' => 'abc', 'queue' => 'medium', 'args' => [{ 'arguments' => [url, phone] }] }

    described_class::SIDEKIQ_ERROR_HANDLER.call(StandardError.new("erro #{phone} #{url}"), { context: 'Job raised exception', job: job }, config)

    expect(output.string).not_to include(phone, token)
    expect(output.string).to include('WebhookJob', 'abc', 'StandardError')
  end
end
