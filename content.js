/* content.js */
(function() {
    let dictationModeEnabled = false;

    // Use a MutationObserver to watch for the transcript panel to appear or update
    const observer = new MutationObserver((mutations) => {
        // Try to find the transcript engagement panel
        const engagementPanels = document.querySelectorAll('ytd-engagement-panel-section-list-renderer');
        let transcriptPanel = null;
        for (const panel of engagementPanels) {
            if (panel.getAttribute('target-id') === 'engagement-panel-searchable-transcript' || 
                panel.querySelector('ytd-transcript-search-panel-renderer')) {
                transcriptPanel = panel;
                break;
            }
        }

        if (transcriptPanel && transcriptPanel.getAttribute('visibility') !== 'ENGAGEMENT_PANEL_VISIBILITY_HIDDEN') {
            injectToggleButton(transcriptPanel);
            if (dictationModeEnabled) {
                applyDictationMode(transcriptPanel);
            }
        }
    });

    observer.observe(document.body, { childList: true, subtree: true });

    function injectToggleButton(panel) {
        // Prevent duplicate buttons
        if (panel.querySelector('.dictation-toggle-btn')) return;

        const header = panel.querySelector('#header');
        if (!header) return;

        const btn = document.createElement('button');
        btn.className = 'dictation-toggle-btn';
        btn.innerHTML = '🎧 Practice Dictation: OFF';
        btn.style.cssText = `
            margin: 8px 16px;
            padding: 8px 16px;
            background-color: #272727;
            color: #fff;
            border: 1px solid #717171;
            border-radius: 18px;
            font-size: 1.4rem;
            font-weight: 500;
            cursor: pointer;
            z-index: 9999;
            transition: background-color 0.2s;
        `;

        btn.addEventListener('mouseenter', () => {
            if (!dictationModeEnabled) btn.style.backgroundColor = '#3f3f3f';
        });
        btn.addEventListener('mouseleave', () => {
            if (!dictationModeEnabled) btn.style.backgroundColor = '#272727';
        });

        btn.addEventListener('click', () => {
            dictationModeEnabled = !dictationModeEnabled;
            btn.innerHTML = dictationModeEnabled ? '🎧 Practice Dictation: ON' : '🎧 Practice Dictation: OFF';
            btn.style.backgroundColor = dictationModeEnabled ? '#2ba640' : '#272727';
            btn.style.borderColor = dictationModeEnabled ? '#2ba640' : '#717171';
            
            if (dictationModeEnabled) {
                applyDictationMode(panel);
            } else {
                removeDictationMode(panel);
            }
        });

        header.appendChild(btn);
    }

    function applyDictationMode(panel) {
        const segments = panel.querySelectorAll('ytd-transcript-segment-renderer');
        segments.forEach(segment => {
            if (segment.querySelector('.dictation-container')) return;

            // YouTube occasionally changes their class structures. We check for common ones.
            const textContainer = segment.querySelector('.segment-text') || segment.querySelector('yt-formatted-string');
            if (!textContainer) return;

            const originalText = textContainer.textContent.trim();
            
            // Hide original text
            textContainer.style.display = 'none';

            // Create dictation input UI
            const container = document.createElement('div');
            container.className = 'dictation-container';

            const input = document.createElement('input');
            input.type = 'text';
            input.className = 'dictation-input';
            input.placeholder = 'Type here...';

            const checkBtn = document.createElement('button');
            checkBtn.className = 'dictation-btn check-btn';
            checkBtn.innerHTML = '✔️';
            checkBtn.title = 'Check';

            const revealBtn = document.createElement('button');
            revealBtn.className = 'dictation-btn reveal-btn';
            revealBtn.innerHTML = '👁️';
            revealBtn.title = 'Reveal Answer';

            const feedback = document.createElement('span');
            feedback.className = 'dictation-feedback';

            container.appendChild(input);
            container.appendChild(checkBtn);
            container.appendChild(revealBtn);
            container.appendChild(feedback);

            // Insert container after the hidden text
            textContainer.parentNode.insertBefore(container, textContainer.nextSibling);

            // Stop click propagation on input so it doesn't trigger the video play to skip around
            container.addEventListener('click', (e) => e.stopPropagation());
            input.addEventListener('click', (e) => e.stopPropagation());

            const checkAnswer = () => {
                const normalizedInput = normalizeText(input.value);
                const normalizedTarget = normalizeText(originalText);

                if (normalizedInput === normalizedTarget) {
                    input.classList.remove('incorrect');
                    input.classList.add('correct');
                    feedback.innerHTML = '✅';
                    textContainer.style.display = 'block'; 
                    textContainer.style.color = '#2ba640'; 
                } else {
                    input.classList.remove('correct');
                    input.classList.add('incorrect');
                    feedback.innerHTML = '❌';
                }
            };

            input.addEventListener('keydown', (e) => {
                // Prevent spacebar from pausing video when focused
                e.stopPropagation(); 
                if (e.key === 'Enter') {
                    checkAnswer();
                }
            });

            checkBtn.addEventListener('click', checkAnswer);

            let isRevealed = false;

            revealBtn.addEventListener('click', () => {
                isRevealed = !isRevealed;
                if (isRevealed) {
                    // Hiện text, ẩn input
                    textContainer.style.display = 'block';
                    // Đặt màu chữ có thể khác biệt chút xíu hoặc text cũ
                    textContainer.style.color = '#afafaf'; // Màu xám nhạt để biết là đang xem trước
                    input.style.display = 'none';
                    checkBtn.style.display = 'none';
                    feedback.style.display = 'none';
                    revealBtn.style.opacity = '0.5'; // Làm mờ nút con mắt đi chút
                } else {
                    // Ẩn text, hiện lại input
                    textContainer.style.display = 'none';
                    input.style.display = '';
                    checkBtn.style.display = '';
                    feedback.style.display = '';
                    revealBtn.style.opacity = '1';
                }
            });
        });
    }

    function removeDictationMode(panel) {
        const segments = panel.querySelectorAll('ytd-transcript-segment-renderer');
        segments.forEach(segment => {
            const container = segment.querySelector('.dictation-container');
            if (container) {
                container.remove();
            }
            const textContainer = segment.querySelector('.segment-text') || segment.querySelector('yt-formatted-string');
            if (textContainer) {
                textContainer.style.display = ''; // Reset display
                textContainer.style.color = ''; // Reset color
            }
        });
    }

    function normalizeText(text) {
        // Ignore case, punctuation, and extra spaces
        return text
            .toLowerCase()
            .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?"'♪\[\]]/g, "")
            .replace(/\s{2,}/g, " ")
            .trim();
    }

    // --- Looping Logic ---
    let isLooping = false;
    let loopStartTime = 0;
    let loopEndTime = 0;
    let loopCheckInterval = null;

    function parseTime(timeStr) {
        const parts = timeStr.trim().split(':').reverse();
        let seconds = 0;
        for (let i = 0; i < parts.length; i++) {
            seconds += parseInt(parts[i], 10) * Math.pow(60, i);
        }
        return seconds;
    }

    document.addEventListener('keydown', (e) => {
        // Check if the pressed key is backtick "`"
        if (e.key === '`') {
            e.preventDefault(); 
            const videoElement = document.querySelector('video');
            if (!videoElement) return;

            if (isLooping) {
                // Turn off loop
                isLooping = false;
                if (loopCheckInterval) {
                    clearInterval(loopCheckInterval);
                    loopCheckInterval = null;
                }
                
                // --- Xóa dấu hiệu UI Loop ---
                document.querySelectorAll('.is-looping').forEach(el => {
                    el.style.backgroundColor = '';
                    el.style.borderLeft = '';
                    el.classList.remove('is-looping');
                });

                // Continue playing if paused
                if (videoElement.paused) {
                    videoElement.play();
                }
            } else {
                // Turn on loop
                const activeSegment = document.querySelector('ytd-transcript-segment-renderer[active]') || 
                                      document.querySelector('ytd-transcript-segment-renderer.active');
                if (!activeSegment) return;

                const timeContainer = activeSegment.querySelector('.segment-timestamp');
                if (!timeContainer) return;

                loopStartTime = parseTime(timeContainer.textContent);
                
                let nextSegment = activeSegment.nextElementSibling;
                if (nextSegment && nextSegment.tagName.toLowerCase() === 'ytd-transcript-segment-renderer') {
                    const nextTimeContainer = nextSegment.querySelector('.segment-timestamp');
                    if (nextTimeContainer) {
                        loopEndTime = parseTime(nextTimeContainer.textContent);
                    } else {
                        loopEndTime = loopStartTime + 5; // fallback
                    }
                } else {
                    loopEndTime = loopStartTime + 5; // fallback
                }

                if (loopEndTime - loopStartTime < 0.5) {
                    loopEndTime = loopStartTime + 3; // ensure it plays at least something
                }

                // --- Thêm dấu hiệu UI Loop ---
                document.querySelectorAll('.is-looping').forEach(el => {
                    el.style.backgroundColor = '';
                    el.style.borderLeft = '';
                    el.classList.remove('is-looping');
                });
                
                activeSegment.classList.add('is-looping');
                activeSegment.style.backgroundColor = 'rgba(43, 166, 64, 0.2)'; // Màu xanh lá nhạt
                activeSegment.style.borderLeft = '4px solid #2ba640'; // Viền xanh lá bên trái để dễ nhận biết

                // Restart current segment
                videoElement.currentTime = loopStartTime;
                videoElement.play();
                isLooping = true;

                // Loop check
                if (loopCheckInterval) clearInterval(loopCheckInterval);
                loopCheckInterval = setInterval(() => {
                    if (isLooping && videoElement.currentTime >= loopEndTime) {
                        videoElement.currentTime = loopStartTime;
                        videoElement.play();
                    }
                }, 100);
            }
        }
    });

})();
