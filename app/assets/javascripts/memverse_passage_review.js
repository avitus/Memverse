var reviewState = {
    // setup
    initialize: function () {
        // Retrieve passages that are due for review
        $.getJSON('passages/due.json', function (data) {

            var items = [];

            // Build list
            $.each(data, function( index, mv ) {
                var item = $('<li/>', { 'class': 'upcoming-verse-ref white2', id: mv.id });
                if ($('.heritage-passage-picker').length) {
                    $('<button/>', { type: 'button', text: mv.ref }).appendTo(item);
                } else {
                    item.text(mv.ref);
                }
                items.push(item[0].outerHTML);
            });

            // Add entire list
            $('<ul/>', { 'class': 'passage-list', html: items.join('') }).appendTo('.upcoming-passages');

            // Load first passage
            reviewState.autoAdvancePassage();

        });

    },

    selectPassage: function ( passageRef, passageID ) {
        // retrieve memory verses for passage
        $.getJSON('passages/' + passageID + '/memverses.json', function (data) {
            // display passage
            mvDisplayPassageForReview( passageRef, passageID, data )
        });
    },

    clearCurrentPassage: function () {
        // check whether user has completed the review of the passage
        var passageNotReviewed = $(".due-mv").length;
        var passageID          = $(".passage-id").html();

        if (passageID) {
            if (passageNotReviewed) {
                $('.passage-list #' + passageID).appendTo('.passage-list').fadeIn(); // show passage again at end of list
            } else {
                $('.passage-list #' + passageID).remove(); // remove from upcoming passages
            }
        }

        $(".passage-text").empty();
        $(".passage-title").empty();
    },

    autoAdvancePassage: function ( ) {

        var $nextPassage  = [];

        reviewState.clearCurrentPassage();  // Clear current passage

        // Select next passage from top of list
        $nextPassage = $( ".upcoming-passages" ).find(".upcoming-verse-ref").first();

        if ($nextPassage.length) {
            $nextPassage.fadeOut('slow');
            reviewState.selectPassage( $nextPassage.text(), $nextPassage.attr('id') );
        } else {
            log_progress( memverseUserID );
            window.location="./progress";
        }

        return false;  // prevent default behavior
    },

    gotoNextVerseDue: function ( $currentVerse ) {

        var $nextDue      = $currentVerse.nextAll(".due-mv").first();
        var $firstSkipped

        // If there are more verses due in the passage
        if ($nextDue.length) {
            // Scroll to next verse
            reviewState.scrollToVerse( $nextDue );

        // Check for earlier verses in passage that were skipped
        } else if ( $currentVerse.siblings(".due-mv").length ) {
            // find first skipped verse
            $firstSkipped = $currentVerse.siblings(".due-mv").first();
            // Scroll to prior verse
            reviewState.scrollToVerse( $firstSkipped );

        // Get next passage if no more verses on this one
        } else {

            reviewState.autoAdvancePassage();

        }
    },

    scrollToVerse: function ( $verse ) {
        var verse = $verse[0];
        if (!verse) return;

        var input = verse.querySelector('.blank-word');
        var target = input || verse.querySelector('.passage-rating') || verse;
        // Focusing an input can otherwise start a second, immediate browser scroll.
        if (input) input.focus({ preventScroll: true });

        var rect = target.getBoundingClientRect();
        var viewport = window.visualViewport;
        var height = viewport ? viewport.height : window.innerHeight;
        var middle = (viewport ? viewport.offsetTop : 0) + height / 2;
        var distance = rect.top + rect.height / 2 - middle;
        if (Math.abs(distance) <= height * 0.08) return;

        var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollBy({ top: distance, behavior: reduceMotion ? 'instant' : 'smooth' });
    }
};

/******************************************************************************
 * Display passage for review
 ******************************************************************************/
function mvDisplayPassageForReview( passageRef, passageID, verses ) {

    var $new_vs

    // display reference
    $('.passage-title').text( passageRef );
    $('.passage-id').html( passageID );

    // clear out existing passage
    // $('.passage-text').empty();

    // wrap single verse in array
    if( !($.isArray(verses)) ) { verses = [ verses ]; }

    $.each (verses, function(i, vs) {

        // Show full text if verse is not due else build input fields
        $new_vs = mvDue(vs) ? buildVerseBlank( vs ) : buildVerseText( vs ) ;
        // Display verse on page
        $('.passage-text').append($new_vs);

    });

    // Scroll to first verse due
    reviewState.scrollToVerse( $('.passage-text').find('.due-mv').first() );

};

/******************************************************************************
 * Returns a blank input box for verse in passage review
 ******************************************************************************/
function buildVerseBlank( jsonMV ) {

    var testInterval    = jsonMV.test_interval;
    var blankPercentage = testInterval * 5 + 25;

    // Build HTML for each verse
    var $new_vs = $('<div/>').addClass('single-verse-in-passage due-mv')

        // add scoring buttons
        .append( $('<div class="passage-rating" />')
            .append('<div class="tool-tip-nav">Rate:</div>')
            .append($('<div class="mv-id" />').text( jsonMV.id ))
            .append( $('<div class="score-test-buttons" />')
                .append( $('<span class="submit" q="1" />').text(1))
                .append( $('<span class="submit" q="2" />').text(2))
                .append( $('<span class="submit" q="3" />').text(3))
                .append( $('<span class="submit" q="4" />').text(4))
                .append( $('<span class="submit" q="5" />').text(5))
            )
        )

        // verse reference
        .append( $('<div class="ref-and-text" />')
            .append($('<span class="versenum superscript"/>').text( jsonMV.versenum ))
            .append($('<span class="full-text"           />').html( blankifyVerse(jsonMV.text, blankPercentage)))
            .append($('<span class="mv-id"               />').text( jsonMV.id       ))
        );

    return $new_vs
}

/******************************************************************************
 * Returns a verse in passage review that is not due
 ******************************************************************************/
function buildVerseText( jsonMV ) {

    // Build HTML for each verse
    var $new_vs = $('<div/>').addClass('single-verse-in-passage')

        // verse reference
        .append( $('<div class="ref-and-text" />')
            .append($('<span class="versenum superscript" />').text( jsonMV.versenum ))
            .append($('<span class="full-text"            />').text( jsonMV.text     ))
        );

    return $new_vs

}

/******************************************************************************
 * Handle user input for Passage Review
 *
 * Keep focus on the same input when advancing on mobile keyboards.
 *
 ******************************************************************************/
function mvMirrorNextInput( $inputCell ) {

    if ( $inputCell.next().is("input") ) {

        // to support iOS, we update the current input to mirror the next input
        $inputCell.stop(true).removeAttr('placeholder');
        $inputCell.attr("name", $inputCell.next().attr("name"));
        $inputCell.css ("width", $inputCell.next().css("width"));
        $inputCell.val( $inputCell.next().val() );

        // and then we remove the next input
        $inputCell.next().remove();

    } else {

        var $verse = $inputCell.closest('.single-verse-in-passage');
        $inputCell.remove();
        if (!$verse.find('.blank-word').length) reviewState.scrollToVerse($verse);
    }
}

function mvPassageReviewHandleInput( $inputCell, correctWord, userGuess, e ) {

    // Word correct ==> next word (using flexible matching)
    // Note: We already checked for match in the keyup handler, so this check is redundant
    // but kept for compatibility with arrow key handling
    if ( flexibleTextMatch( correctWord, userGuess ) ) {

        // Calculate the width the span will need and preserve input width to prevent layout shift
        var currentWidth = $inputCell.width();
        var $span = $("<span>").text(correctWord + " ").css({
            'display': 'inline-block',
            'min-width': currentWidth + 'px'
        });

        $inputCell.before( $span );                               // insert the correct word with preserved width
        $inputCell.before( $inputCell.nextUntil("input") );       // move subsequent revealed words ahead of input
        mvMirrorNextInput( $inputCell );                          // update the input box

    }

    else if ( e.keyCode === 40 ) {
        mvShowPassageHint( $inputCell, 1100 );
    }
    else if ( e.keyCode === 38 ) {
        mvShowPassageHint( $inputCell.add($inputCell.nextAll("input.blank-word")), 2000 );
    }

}

function mvShowPassageHint( $blanks, duration ) {
    // Keep the answer out of the editable value so a retry can start immediately.
    $blanks.stop(true).val('').attr('placeholder', function() {
        return this.name;
    }).delay(duration).queue(function(next) {
        $(this).removeAttr('placeholder');
        next();
    });
}
