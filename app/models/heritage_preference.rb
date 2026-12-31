# Only members using Heritage have a row. Classic needs no backfill.
class HeritagePreference < ApplicationRecord
  belongs_to :user
end
