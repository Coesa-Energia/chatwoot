class ApplicationJob < ActiveJob::Base
  # https://api.rubyonrails.org/v5.2.1/classes/ActiveJob/Exceptions/ClassMethods.html
  self.log_arguments = false

  discard_on ActiveJob::DeserializationError do |job, error|
    Rails.logger.info("Skipping #{job.class} job_id=#{job.job_id} because of ActiveJob::DeserializationError (#{error.message})")
  end
end
