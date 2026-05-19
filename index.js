
//  GAME STATE
const gameState = {
  cards: [],
  firstCard: null,
  secondCard: null,
  isLocked: false,
  clicks: 0,
  matchedPairs: 0,
  totalPairs: 6,
  timeRemaining: 90,
  timerInterval: null,
  gameActive: false,
  difficulty: 'medium',
  pokemonData: [],
  powerupUsed: false,
  powerupActive: false,
  theme: 'light'
};

const DIFFICULTY_SETTINGS = {
  easy: { cards: 8, time: 60 },
  medium: { cards: 12, time: 90 },
  hard: { cards: 16, time: 120 }
};

// INITIALIZATION 
$(document).ready(function () {
  initializeTheme();
  attachEventListeners();
  startGame();
});

function initializeTheme() {
  const savedTheme = localStorage.getItem('theme') || 'light';
  gameState.theme = savedTheme;
  
  if (savedTheme === 'dark') {
    $('body').addClass('dark-theme');
    $('#theme-select').val('dark');
  } else {
    $('body').removeClass('dark-theme');
    $('#theme-select').val('light');
  }
}

function attachEventListeners() {
  $('#start-btn').on('click', startGame);
  $('#reset-btn').on('click', resetGame);
  $('#theme-select').on('change', changeTheme);
  $('#difficulty-select').on('change', changeDifficulty);
  $('#powerup-btn').on('click', activatePowerup);
  $('#message-btn').on('click', resetGame);
}

function changeTheme() {
  const selectedTheme = $('#theme-select').val();
  gameState.theme = selectedTheme;
  localStorage.setItem('theme', selectedTheme);
  
  if (selectedTheme === 'dark') {
    $('body').addClass('dark-theme');
  } else {
    $('body').removeClass('dark-theme');
  }
}

function changeDifficulty() {
  const selectedDifficulty = $('#difficulty-select').val();
  gameState.difficulty = selectedDifficulty;
  
  // Reset to prepare for new game
  if (gameState.gameActive) {
    startGame();
  }
}

// FETCH POKEMON DATA 
async function fetchPokemonData(count) {
  try {
    // Fetch all pokemon list
    const listResponse = await fetch('https://pokeapi.co/api/v2/pokemon?limit=1500');
    const listData = await listResponse.json();
    
    // Get random pokemon IDs
    const randomIndices = getRandomIndices(listData.results.length, count);
    const selectedPokemon = randomIndices.map(i => listData.results[i]);
    
    // Create pairs by duplicating
    const pairs = [];
    for (let pokemon of selectedPokemon) {
      pairs.push(pokemon);
      pairs.push(pokemon);
    }
    
    // Shuffle the pairs
    shuffleArray(pairs);
    
    // Fetch detailed data for each unique pokemon
    const pokemonDetails = [];
    for (let pokemon of selectedPokemon) {
      try {
        const response = await fetch(pokemon.url);
        const data = await response.json();
        const imageUrl = data.sprites?.other?.['official-artwork']?.front_default ||
          data.sprites?.front_default ||
          'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/1.png';
        
        pokemonDetails.push({
          name: pokemon.name,
          imageUrl: imageUrl,
          id: data.id
        });
      } catch (error) {
        console.error(`Error fetching details for ${pokemon.name}:`, error);
      }
    }
    
    // Map pairs to detailed data
    const cardsData = pairs.map(pokemon => {
      const detail = pokemonDetails.find(p => p.name === pokemon.name);
      return {
        name: pokemon.name,
        imageUrl: detail?.imageUrl || 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/1.png',
        id: detail?.id || 1
      };
    });
    
    return cardsData;
  } catch (error) {
    console.error('Error fetching Pokemon data:', error);
    // Return fallback data if API fails
    return getFallbackPokemonData(count);
  }
}

function getRandomIndices(max, count) {
  const indices = [];
  while (indices.length < count) {
    const randomIndex = Math.floor(Math.random() * max);
    if (!indices.includes(randomIndex)) {
      indices.push(randomIndex);
    }
  }
  return indices;
}

function shuffleArray(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
}

function getFallbackPokemonData(count) {
  const fallbackPokemon = [
    { name: 'bulbasaur', imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/1.png' },
    { name: 'ivysaur', imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/2.png' },
    { name: 'venusaur', imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/3.png' },
    { name: 'charmander', imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/4.png' },
    { name: 'charmeleon', imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/5.png' },
    { name: 'charizard', imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/6.png' },
    { name: 'squirtle', imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/7.png' },
    { name: 'wartortle', imageUrl: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/8.png' }
  ];
  
  const pairs = [];
  for (let i = 0; i < count; i++) {
    const pokemon = fallbackPokemon[i % fallbackPokemon.length];
    pairs.push(pokemon);
    pairs.push(pokemon);
  }
  
  shuffleArray(pairs);
  return pairs;
}

// START GAME
async function startGame() {
  clearInterval(gameState.timerInterval);
  
  const settings = DIFFICULTY_SETTINGS[gameState.difficulty];
  gameState.totalPairs = settings.cards / 2;
  gameState.timeRemaining = settings.time;
  gameState.clicks = 0;
  gameState.matchedPairs = 0;
  gameState.isLocked = false;
  gameState.firstCard = null;
  gameState.secondCard = null;
  gameState.gameActive = true;
  gameState.powerupUsed = false;
  gameState.powerupActive = false;
  
  $('#message-overlay').removeClass('show');
  
  // Update UI
  updateStatus();
  updatePowerupUI();
  
  $('#theme-select, #difficulty-select').prop('disabled', true);

  console.log(`Fetching ${gameState.totalPairs} unique Pokemon...`);
  gameState.cards = await fetchPokemonData(gameState.totalPairs);
  renderCards();
  
  startTimer();
}

// RENDER CARDS 
function renderCards() {
  const gameGrid = $('#game_grid');
  gameGrid.empty();
  
  gameState.cards.forEach((cardData, index) => {
    const card = $(`
      <div class="card" data-index="${index}" data-name="${cardData.name}">
        <img class="front_face" src="${cardData.imageUrl}" alt="${cardData.name}">
        <div class="back_face"><img src="back.webp" alt="card back"></div>
      </div>
    `);
    
    card.on('click', function () {
      onCardClick($(this));
    });
    
    gameGrid.append(card);
  });
}

//CARD CLICK HANDLER
function onCardClick($card) {
  if (!gameState.gameActive) return;
  
  // If already flipped or matched, do nothing
  if ($card.hasClass('flip') || $card.hasClass('matched')) {
    return;
  }
  
  // If locked (two cards already flipped or animating), do nothing
  if (gameState.isLocked) {
    return;
  }
  
  // Check if clicking while animation is in progress
  if ($card.is(':animated')) {
    return;
  }
  
  // Flip the card
  $card.addClass('flip');
  gameState.clicks++;
  updateStatus();
  
  if (!gameState.firstCard) {
    gameState.firstCard = $card;
  } else if (!gameState.secondCard) {
    gameState.secondCard = $card;
    gameState.isLocked = true;
    
    checkForMatch();
  }
}

//CHECK FOR MATCH
function checkForMatch() {
  const isMatch = gameState.firstCard.data('name') === gameState.secondCard.data('name');
  
  if (isMatch) {
    handleMatch();
  } else {
    handleMismatch();
  }
}

function handleMatch() {
  gameState.firstCard.addClass('matched').off('click');
  gameState.secondCard.addClass('matched').off('click');
  
  gameState.matchedPairs++;
  updateStatus();
  
  resetCards();
  
  // Check for win
  if (gameState.matchedPairs === gameState.totalPairs) {
    endGame(true);
  }
}

function handleMismatch() {
  setTimeout(() => {
    gameState.firstCard.removeClass('flip');
    gameState.secondCard.removeClass('flip');
    
    resetCards();
  }, 1000);
}

function resetCards() {
  gameState.firstCard = null;
  gameState.secondCard = null;
  gameState.isLocked = false;
}

// TIMER  
function startTimer() {
  clearInterval(gameState.timerInterval);
  
  gameState.timerInterval = setInterval(() => {
    gameState.timeRemaining--;
    updateStatus();
    
    if (gameState.timeRemaining <= 0) {
      clearInterval(gameState.timerInterval);
      endGame(false);
    }
  }, 1000);
}

// END GAME  
function endGame(isWin) {
  gameState.gameActive = false;
  clearInterval(gameState.timerInterval);
  gameState.isLocked = true;
  
  // Re-enable selectors
  $('#theme-select, #difficulty-select').prop('disabled', false);
  
  const overlay = $('#message-overlay');
  const title = $('#message-title');
  const text = $('#message-text');
  
  if (isWin) {
    title.text(' You Won! ');
    text.html(`Amazing job! You matched all ${gameState.totalPairs} pairs in ${gameState.clicks} clicks!<br>Time remaining: ${gameState.timeRemaining}s`);
  } else {
    title.text(' Game Over!');
    text.html(`Time's up! You matched ${gameState.matchedPairs}/${gameState.totalPairs} pairs in ${gameState.clicks} clicks.<br>Try again!`);
  }
  
  overlay.addClass('show');
}

// RESET GAME
function resetGame() {
  clearInterval(gameState.timerInterval);
  
  gameState.cards = [];
  gameState.firstCard = null;
  gameState.secondCard = null;
  gameState.isLocked = false;
  gameState.clicks = 0;
  gameState.matchedPairs = 0;
  gameState.timeRemaining = 0;
  gameState.gameActive = false;
  gameState.powerupUsed = false;
  gameState.powerupActive = false;
  
  $('#game_grid').empty();
  $('#message-overlay').removeClass('show');
  updateStatus();
  updatePowerupUI();

  $('#theme-select, #difficulty-select').prop('disabled', false);
}

// UPDATE STATUS DISPLAY  
function updateStatus() {
  $('#timer').text(Math.max(0, gameState.timeRemaining));
  $('#clicks').text(gameState.clicks);
  $('#matched').text(gameState.matchedPairs);
  $('#total-pairs').text(gameState.totalPairs);
  $('#pairs-left').text(gameState.totalPairs - gameState.matchedPairs);
}

// POWER-UP FEATURE 
function activatePowerup() {
  if (!gameState.gameActive || gameState.powerupUsed || gameState.powerupActive) {
    return;
  }
  
  gameState.powerupActive = true;
  gameState.powerupUsed = true;
  
  // Reveal all cards
  $('.card').addClass('flip').addClass('powerup-revealed');
  
  updatePowerupUI();
  
  // After 3 seconds, hide cards again (but keep matched ones visible)
  setTimeout(() => {
    $('.card').not('.matched').not('.flip-by-player').removeClass('flip');
    gameState.powerupActive = false;
  }, 3000);
}

function updatePowerupUI() {
  const btn = $('#powerup-btn');
  const info = $('#powerup-info');
  
  if (gameState.powerupUsed) {
    btn.prop('disabled', true);
    info.text('Used!').addClass('used');
  } else if (gameState.gameActive) {
    btn.prop('disabled', false);
    info.text('Available!').removeClass('used');
  } else {
    btn.prop('disabled', true);
    info.text('Not active').removeClass('used');
  }
}