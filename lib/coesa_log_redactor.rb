require 'digest'

module CoesaLogRedactor
  RELAY_PATH = %r{(chatwoot-relay/)[^/?#\s"'\\]+}i
  PHONE = /(?<![\w-])(?:\+\d{10,15}|55\d{10,11})(?![\w-])/
  WHATSAPP_LOCK = /(WHATSAPP_MESSAGE_CREATE_LOCK::\d+::)([^\s"'\\,;)\]}]+)/
  WAMID = %r{wamid\.[A-Za-z0-9+/=_-]{8,}}

  module MaskedFormatter
    def call(*)
      CoesaLogRedactor.mask_identifiers(super)
    end
  end

  def self.mask_identifiers(line)
    line.to_s
        .gsub(WHATSAPP_LOCK) { "#{Regexp.last_match(1)}***#{Regexp.last_match(2)[-4..]}" }
        .gsub(WAMID) { |id| "wamid.[#{Digest::SHA256.hexdigest(id)[0, 10]}]" }
  end

  def self.scrub(text)
    mask_identifiers(text).gsub(RELAY_PATH, '\1[redacted]').gsub(PHONE) { |phone| "***#{phone[-4..]}" }
  end

  def self.job_summary(context)
    job = context[:job] || {}
    {
      context: context[:context],
      class: job['wrapped'] || job['class'],
      jid: job['jid'],
      queue: job['queue'],
      retry_count: job['retry_count']
    }.compact
  end

  SIDEKIQ_ERROR_HANDLER = lambda do |error, context, config = Sidekiq.default_configuration|
    logger = config.logger
    logger.warn(Sidekiq.dump_json(job_summary(context))) unless context.empty?
    logger.warn("#{error.class.name}: #{scrub(error.message)}")
    logger.warn(config[:backtrace_cleaner].call(error.backtrace).join("\n")) if error.backtrace
  end
end
