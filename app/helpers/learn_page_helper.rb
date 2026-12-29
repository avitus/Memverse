module LearnPageHelper
  def learn_page_config
    {
      labels: I18n.t('learn_page', locale: :en).deep_merge(I18n.t('learn_page', default: {})),
      query: params[:verse].to_s, addUrl: add_verse_path,
      translations: TRANSLATIONS.transform_values { |translation| translation[:name] },
      initial: Array(@practice_list).map do |item|
        verse = item.verse
        { id: item.id, ref: verse.ref_long, tl: verse.translation, text: verse.text }
      end,
      urls: { verse: lookup_user_verse_path(format: :json), passage: lookup_user_passage_path(format: :json),
              tag: mv_tag_search_path(format: :json) }
    }
  end
end
