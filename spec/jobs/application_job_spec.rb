require 'rails_helper'

RSpec.describe ApplicationJob, type: :job do
  include ActiveJob::TestHelper

  let(:phone) { '5531999990000' }
  let(:output) { StringIO.new }

  around do |example|
    previous = ActiveJob::Base.logger
    ActiveJob::Base.logger = ActiveSupport::TaggedLogging.new(Logger.new(output))
    example.run
    ActiveJob::Base.logger = previous
  end

  before do
    stub_const('LogProbeJob', Class.new(described_class) do
      def perform(_phone, fail_run = false)
        raise 'falha ficticia' if fail_run
      end
    end)
  end

  it 'never writes arguments on success' do
    perform_enqueued_jobs { LogProbeJob.perform_later(phone) }

    expect(output.string).to include('LogProbeJob')
    expect(output.string).not_to include(phone)
  end

  it 'never writes arguments on failure' do
    expect { perform_enqueued_jobs { LogProbeJob.perform_later(phone, true) } }.to raise_error(StandardError)

    expect(output.string).to include('falha ficticia')
    expect(output.string).not_to include(phone)
  end
end
