# frozen_string_literal: true

require 'rails_helper'

RSpec.describe RegistrationConversion do
  describe '.enabled?' do
    it 'requires production and a server key even when staging shares the production database' do
      allow(ENV).to receive(:[]).and_call_original
      allow(ENV).to receive(:[]).with('OPENAI_AD_CONVERSION').and_return('test-key')
      allow(Rails).to receive(:env).and_return(ActiveSupport::EnvironmentInquirer.new('staging'))
      expect(described_class.enabled?).to be(false)

      allow(Rails).to receive(:env).and_return(ActiveSupport::EnvironmentInquirer.new('production'))
      expect(described_class.enabled?).to be(true)
      allow(ENV).to receive(:[]).with('OPENAI_AD_CONVERSION').and_return(nil)
      expect(described_class.enabled?).to be(false)
    end
  end
end
