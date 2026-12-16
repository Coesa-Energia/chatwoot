# Be sure to restart your server when you modify this file.

# Configure sensitive parameters which will be filtered from the log file.
Rails.application.config.filter_parameters += [
  :password, :secret, :_key, :auth, :crypt, :salt, :certificate, :otp, :access, :private, :protected, :ssn,
  :install_url, :otp_secret, :otp_code, :backup_code, :mfa_token, :otp_backup_codes
]

# Regex to filter all occurrences of 'token' in keys except for 'website_token'
filter_regex = /\A(?!.*\bwebsite_token\b).*token/i

# Apply the regex for filtering
Rails.application.config.filter_parameters += [filter_regex]

require Rails.root.join('lib/coesa_log_redactor')

Rails.application.config.filter_parameters += [
  /\A(phone|phone_number|display_phone_number|wa_id|from|to|recipient_id|contacts|messages|message_echoes|content|processed_message_content|q)\z/i,
  lambda do |_key, value|
    value.gsub!(CoesaLogRedactor::RELAY_PATH, '\1[redacted]') if value.is_a?(String) && !value.frozen?
  end
]
