namespace MemverseApp.Core.Data;

static class Bible
{
    public static readonly Book[] Books = new Book[]
    {
new Book() { Id =  0, Abbreviation="Gen"    , Name="Genesis"             , ChapterEndings= new [] {31,25,24,26,32,22,24,22,29,32,32,20,18,24,21,16,27,33,38,18,34,24,20,67,34,35,46,22,35,43,55,32,20,31,29,43,36,30,23,23,57,38,34,34,28,34,31,22,33,26,} },
new Book() { Id =  1, Abbreviation="Exo"    , Name="Exodus"              , ChapterEndings= new [] {22,25,22,31,23,30,25,32,35,29,10,51,22,31,27,36,16,27,25,26,36,31,33,18,40,37,21,43,46,38,18,35,23,35,35,38,29,31,43,38,} },
new Book() { Id =  2, Abbreviation="Lev"    , Name="Leviticus"           , ChapterEndings= new [] {17,16,17,35,19,30,38,36,24,20,47,8,59,57,33,34,16,30,37,27,24,33,44,23,55,46,34,} },
new Book() { Id =  3, Abbreviation="Num"    , Name="Numbers"             , ChapterEndings= new [] {54,34,51,49,31,27,89,26,23,36,35,16,33,45,41,50,13,32,22,29,35,41,30,25,18,65,23,31,40,16,54,42,56,29,34,13,} },
new Book() { Id =  4, Abbreviation="Deu"    , Name="Deuteronomy"         , ChapterEndings= new [] {46,37,29,49,33,25,26,20,29,22,32,32,18,29,23,22,20,22,21,20,23,30,25,22,19,19,26,68,29,20,30,52,29,12,} },
new Book() { Id =  5, Abbreviation="Jos"    , Name="Joshua"              , ChapterEndings= new [] {18,24,17,24,15,27,26,35,27,43,23,24,33,15,63,10,18,28,51,9,45,34,16,33,} },
new Book() { Id =  6, Abbreviation="Jdg"    , Name="Judges"              , ChapterEndings= new [] {36,23,31,24,31,40,25,35,57,18,40,15,25,20,20,31,13,31,30,48,25,} },
new Book() { Id =  7, Abbreviation="Rut"    , Name="Ruth"                , ChapterEndings= new [] {22,23,18,22,} },
new Book() { Id =  8, Abbreviation="1Sa"    , Name="1 Samuel"            , ChapterEndings= new [] {28,36,21,22,12,21,17,22,27,27,15,25,23,52,35,23,58,30,24,42,15,23,29,22,44,25,12,25,11,31,13,} },
new Book() { Id =  9, Abbreviation="2Sa"    , Name="2 Samuel"            , ChapterEndings= new [] {27,32,39,12,25,23,29,18,13,19,27,31,39,33,37,23,29,33,43,26,22,51,39,25,} },
new Book() { Id = 10, Abbreviation="1Ki"    , Name="1 Kings"             , ChapterEndings= new [] {53,46,28,34,18,38,51,66,28,29,43,33,34,31,34,34,24,46,21,43,29,53,} },
new Book() { Id = 11, Abbreviation="2Ki"    , Name="2 Kings"             , ChapterEndings= new [] {18,25,27,44,27,33,20,29,37,36,21,21,25,29,38,20,41,37,37,21,26,20,37,20,30,} },
new Book() { Id = 12, Abbreviation="1Ch"    , Name="1 Chronicles"        , ChapterEndings= new [] {54,55,24,43,26,81,40,40,44,14,47,40,14,17,29,43,27,17,19,8,30,19,32,31,31,32,34,21,30,} },
new Book() { Id = 13, Abbreviation="2Ch"    , Name="2 Chronicles"        , ChapterEndings= new [] {17,18,17,22,14,42,22,18,31,19,23,16,22,15,19,14,19,34,11,37,20,12,21,27,28,23,9,27,36,27,21,33,25,33,27,23,} },
new Book() { Id = 14, Abbreviation="Ezr"    , Name="Ezra"                , ChapterEndings= new [] {11,70,13,24,17,22,28,36,15,44,} },
new Book() { Id = 15, Abbreviation="Neh"    , Name="Nehemiah"            , ChapterEndings= new [] {11,20,32,23,19,19,73,18,38,39,36,47,31,} },
new Book() { Id = 16, Abbreviation="Est"    , Name="Esther"              , ChapterEndings= new [] {22,23,15,17,14,14,10,17,32,3,} },
new Book() { Id = 17, Abbreviation="Job"    , Name="Job"                 , ChapterEndings= new [] {22,13,26,21,27,30,21,22,35,22,20,25,28,22,35,22,16,21,29,29,34,30,17,25,6,14,23,28,25,31,40,22,33,37,16,33,24,41,30,24,34,17,} },
new Book() { Id = 18, Abbreviation="Psa"    , Name="Psalms"              , ChapterEndings= new [] {6,12,8,8,12,10,17,9,20,18,7,8,6,7,5,11,15,50,14,9,13,31,6,10,22,12,14,9,11,12,24,11,22,22,28,12,40,22,13,17,13,11,5,26,17,11,9,14,20,23,19,9,6,7,23,13,11,11,17,12,8,12,11,10,13,20,7,35,36,5,24,20,28,23,10,12,20,72,13,19,16,8,18,12,13,17,7,18,52,17,16,15,5,23,11,13,12,9,9,5,8,28,22,35,45,48,43,13,31,7,10,10,9,8,18,19,2,29,176,7,8,9,4,8,5,6,5,6,8,8,3,18,3,3,21,26,9,8,24,13,10,7,12,15,21,10,20,14,9,6,} },
new Book() { Id = 19, Abbreviation="Pro"    , Name="Proverbs"            , ChapterEndings= new [] {33,22,35,27,23,35,27,36,18,32,31,28,25,35,33,33,28,24,29,30,31,29,35,34,28,28,27,28,27,33,31,} },
new Book() { Id = 20, Abbreviation="Ecc"    , Name="Ecclesiastes"        , ChapterEndings= new [] {18,26,22,16,20,12,29,17,18,20,10,14,} },
new Book() { Id = 21, Abbreviation="Son"    , Name="Song of Songs"       , ChapterEndings= new [] {17,17,11,16,16,13,13,14,} },
new Book() { Id = 22, Abbreviation="Isa"    , Name="Isaiah"              , ChapterEndings= new [] {31,22,26,6,30,13,25,22,21,34,16,6,22,32,9,14,14,7,25,6,17,25,18,23,12,21,13,29,24,33,9,20,24,17,10,22,38,22,8,31,29,25,28,28,25,13,15,22,26,11,23,15,12,17,13,12,21,14,21,22,11,12,19,12,25,24,} },
new Book() { Id = 23, Abbreviation="Jer"    , Name="Jeremiah"            , ChapterEndings= new [] {19,37,25,31,31,30,34,22,26,25,23,17,27,22,21,21,27,23,15,18,14,30,40,10,38,24,22,17,32,24,40,44,26,22,19,32,21,28,18,16,18,22,13,30,5,28,7,47,39,46,64,34,} },
new Book() { Id = 24, Abbreviation="Lam"    , Name="Lamentations"        , ChapterEndings= new [] {22,22,66,22,22,} },
new Book() { Id = 25, Abbreviation="Eze"    , Name="Ezekiel"             , ChapterEndings= new [] {28,10,27,17,17,14,27,18,11,22,25,28,23,23,8,63,24,32,14,49,32,31,49,27,17,21,36,26,21,26,18,32,33,31,15,38,28,23,29,49,26,20,27,31,25,24,23,35,} },
new Book() { Id = 26, Abbreviation="Dan"    , Name="Daniel"              , ChapterEndings= new [] {21,49,30,37,31,28,28,27,27,21,45,13,} },
new Book() { Id = 27, Abbreviation="Hos"    , Name="Hosea"               , ChapterEndings= new [] {11,23,5,19,15,11,16,14,17,15,12,14,16,9,} },
new Book() { Id = 28, Abbreviation="Joe"    , Name="Joel"                , ChapterEndings= new [] {20,32,21,} },
new Book() { Id = 29, Abbreviation="Amo"    , Name="Amos"                , ChapterEndings= new [] {15,16,15,13,27,14,17,14,15,} },
new Book() { Id = 30, Abbreviation="Oba"    , Name="Obadiah"             , ChapterEndings= new [] {21,} },
new Book() { Id = 31, Abbreviation="Jon"    , Name="Jonah"               , ChapterEndings= new [] {17,10,10,11,} },
new Book() { Id = 32, Abbreviation="Mic"    , Name="Micah"               , ChapterEndings= new [] {16,13,12,13,15,16,20,} },
new Book() { Id = 33, Abbreviation="Nah"    , Name="Nahum"               , ChapterEndings= new [] {15,13,19,} },
new Book() { Id = 34, Abbreviation="Hab"    , Name="Habakkuk"            , ChapterEndings= new [] {17,20,19,} },
new Book() { Id = 35, Abbreviation="Zep"    , Name="Zephaniah"           , ChapterEndings= new [] {18,15,20,} },
new Book() { Id = 36, Abbreviation="Hag"    , Name="Haggai"              , ChapterEndings= new [] {15,23,} },
new Book() { Id = 37, Abbreviation="Zec"    , Name="Zechariah"           , ChapterEndings= new [] {21,13,10,14,11,15,14,23,17,12,17,14,9,21,} },
new Book() { Id = 38, Abbreviation="Mal"    , Name="Malachi"             , ChapterEndings= new [] {14,17,18,6,} },
new Book() { Id = 39, Abbreviation="Mat"    , Name="Matthew"             , ChapterEndings= new [] {25,23,17,25,48,34,29,34,38,42,30,50,58,36,39,28,27,35,30,34,46,46,39,51,46,75,66,20,} },
new Book() { Id = 40, Abbreviation="Mar"    , Name="Mark"                , ChapterEndings= new [] {45,28,35,41,43,56,37,38,50,52,33,44,37,72,47,20,} },
new Book() { Id = 41, Abbreviation="Luk"    , Name="Luke"                , ChapterEndings= new [] {80,52,38,44,39,49,50,56,62,42,54,59,35,35,32,31,37,43,48,47,38,71,56,53,} },
new Book() { Id = 42, Abbreviation="Joh"    , Name="John"                , ChapterEndings= new [] {51,25,36,54,47,71,53,59,41,42,57,50,38,31,27,33,26,40,42,31,25,} },
new Book() { Id = 43, Abbreviation="Act"    , Name="Acts"                , ChapterEndings= new [] {26,47,26,37,42,15,60,40,43,48,30,25,52,28,41,40,34,28,41,38,40,30,35,27,27,32,44,31,} },
new Book() { Id = 44, Abbreviation="Rom"    , Name="Romans"              , ChapterEndings= new [] {32,29,31,25,21,23,25,39,33,21,36,21,14,23,33,27,} },
new Book() { Id = 45, Abbreviation="1Co"    , Name="1 Corinthians"       , ChapterEndings= new [] {31,16,23,21,13,20,40,13,27,33,34,31,13,40,58,24,} },
new Book() { Id = 46, Abbreviation="2Co"    , Name="2 Corinthians"       , ChapterEndings= new [] {24,17,18,18,21,18,16,24,15,18,33,21,14,} },
new Book() { Id = 47, Abbreviation="Gal"    , Name="Galatians"           , ChapterEndings= new [] {24,21,29,31,26,18,} },
new Book() { Id = 48, Abbreviation="Eph"    , Name="Ephesians"           , ChapterEndings= new [] {23,22,21,32,33,24,} },
new Book() { Id = 49, Abbreviation="Phi"    , Name="Philippians"         , ChapterEndings= new [] {30,30,21,23,} },
new Book() { Id = 50, Abbreviation="Col"    , Name="Colossians"          , ChapterEndings= new [] {29,23,25,18,} },
new Book() { Id = 51, Abbreviation="1Th"    , Name="1 Thessalonians"     , ChapterEndings= new [] {10,20,13,18,28,} },
new Book() { Id = 52, Abbreviation="2Th"    , Name="2 Thessalonians"     , ChapterEndings= new [] {12,17,18,} },
new Book() { Id = 53, Abbreviation="1Ti"    , Name="1 Timothy"           , ChapterEndings= new [] {20,15,16,16,25,21,} },
new Book() { Id = 54, Abbreviation="2Ti"    , Name="2 Timothy"           , ChapterEndings= new [] {18,26,17,22,} },
new Book() { Id = 55, Abbreviation="Tit"    , Name="Titus"               , ChapterEndings= new [] {16,15,15,} },
new Book() { Id = 56, Abbreviation="Phm"    , Name="Philemon"            , ChapterEndings= new [] {25,} },
new Book() { Id = 57, Abbreviation="Heb"    , Name="Hebrews"             , ChapterEndings= new [] {14,18,19,16,14,20,28,13,28,39,40,29,25,} },
new Book() { Id = 58, Abbreviation="Jam"    , Name="James"               , ChapterEndings= new [] {27,26,18,17,20,} },
new Book() { Id = 59, Abbreviation="1Pe"    , Name="1 Peter"             , ChapterEndings= new [] {25,25,22,19,14,} },
new Book() { Id = 60, Abbreviation="2Pe"    , Name="2 Peter"             , ChapterEndings= new [] {21,22,18,} },
new Book() { Id = 61, Abbreviation="1Jo"    , Name="1 John"              , ChapterEndings= new [] {10,29,24,21,21,} },
new Book() { Id = 62, Abbreviation="2Jo"    , Name="2 John"              , ChapterEndings= new [] {13,} },
new Book() { Id = 63, Abbreviation="3Jo"    , Name="3 John"              , ChapterEndings= new [] {15,} },
new Book() { Id = 64, Abbreviation="Jud"    , Name="Jude"                , ChapterEndings= new [] {25,} },
new Book() { Id = 65, Abbreviation="Rev"    , Name="Revelation"          , ChapterEndings= new [] {20,29,22,11,14,17,17,13,21,11,19,17,18,20,8,21,18,24,21,15,27,21,} },
    };
}

class Book
{
    public int Id { get; set; }
    public string Abbreviation { get; set; } = null!;
    public string Name { get; set; } = null!;
    public int[] ChapterEndings { get; set; } = null!;
}
