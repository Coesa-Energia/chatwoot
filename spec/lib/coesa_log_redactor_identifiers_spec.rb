require 'rails_helper'

RSpec.describe CoesaLogRedactor do
  let(:sender_id) { 'BR.5531999990000' }
  let(:lock_key) { format(Redis::Alfred::WHATSAPP_MESSAGE_MUTEX, inbox_id: 20, sender_id: sender_id) }
  let(:wamid) { "wamid.#{Base64.strict_encode64('ficticio-5531999990000')}" }

  def written(formatter)
    output = StringIO.new
    logger = ActiveSupport::Logger.new(output)
    logger.formatter = formatter.extend(described_class::MaskedFormatter)
    logger.info("trava #{lock_key} mensagem #{wamid}")
    output.string
  end

  it 'masks the lock sender and the wamid only in what is written' do
    [Logger::Formatter.new, Sidekiq::Logger::Formatters::JSON.new].each do |formatter|
      line = written(formatter)

      expect(line).to include('WHATSAPP_MESSAGE_CREATE_LOCK::20::***0000', 'wamid.[')
      expect(line).not_to include(sender_id, wamid, '5531999990000')
    end
    expect(lock_key).to eq('WHATSAPP_MESSAGE_CREATE_LOCK::20::BR.5531999990000')
  end

  it 'never raises on a line with invalid bytes and still masks the wamid' do
    [Logger::Formatter.new, Sidekiq::Logger::Formatters::JSON.new].each do |formatter|
      output = StringIO.new
      logger = ActiveSupport::Logger.new(output)
      logger.formatter = formatter.extend(described_class::MaskedFormatter)
      ["linha \xFF #{wamid}", "linha \xFF #{wamid}".b].each { |line| logger.info(line) }

      expect(output.string.scan('wamid.[').size).to eq(2)
      expect(output.string).not_to include(wamid)
    end
    expect(described_class.mask_identifiers("\xFF #{wamid}")).to start_with('? wamid.[')
  end

  it 'keeps the same short tag for the same message so lines can still be matched' do
    expect(described_class.mask_identifiers(wamid)).to eq("wamid.[#{Digest::SHA256.hexdigest(wamid)[0, 10]}]")
    expect(described_class.mask_identifiers("#{wamid}x")).not_to eq(described_class.mask_identifiers(wamid))
  end

  it 'locks and unlocks Redis with the unmasked key and raises with it' do
    lock_manager = instance_double(Redis::LockManager, lock: true, unlock: true)
    allow(Redis::LockManager).to receive(:new).and_return(lock_manager)

    MutexApplicationJob.new.send(:with_lock, lock_key) { nil }

    expect(lock_manager).to have_received(:lock).with(lock_key, Redis::LockManager::LOCK_TIMEOUT)
    expect(lock_manager).to have_received(:unlock).with(lock_key)
    expect(described_class.scrub("Failed to acquire lock for key: #{lock_key}")).not_to include(sender_id)
  end
end
