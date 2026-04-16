// State variables
let currentUser = null;
let currentProfile = null;
let hls = null;
let currentMovie = null;

// UI Utilities
function showToast(msg) {
    const t = document.getElementById('toast');
    t.innerText = msg;
    t.classList.remove('translate-x-full');
    setTimeout(() => t.classList.add('translate-x-full'), 3000);
}

// Routing logic
const views = ['home', 'search', 'browse', 'details', 'player', 'mylist', 'downloads', 'profile', 'settings'];
function hideAllViews() {
    views.forEach(v => document.getElementById(`${v}-view`).classList.add('hidden'));
}

function navigate(view, data = null) {
    if (view === 'player' && data) setupPlayer(data);
    else if (view === 'details' && data) setupDetails(data);

    if (view === 'home') renderHome();
    else if (view === 'search') {
        document.getElementById('search-input').value = '';
        document.getElementById('search-results').innerHTML = '';
        document.getElementById('search-empty').classList.remove('hidden');
    } else if (view === 'browse') filterBrowse();
    else if (view === 'mylist') renderMyList();
    else if (view === 'downloads') renderDownloads();
    else if (view === 'profile') {
        renderProfilesList();
        document.getElementById('bottom-nav').classList.add('hidden');
        document.getElementById('navbar').classList.add('hidden');
    }

    hideAllViews();
    document.getElementById(`${view}-view`).classList.remove('hidden');
    
    if(view !== 'player' && view !== 'profile') {
        document.getElementById('app-content').scrollTo({top: 0, behavior: 'smooth'});
    }

    document.querySelectorAll('.nav-btn').forEach(btn => {
        if(btn.dataset.target === view) {
            btn.classList.add('text-white');
            btn.classList.remove('text-gray-500');
        } else {
            btn.classList.remove('text-white');
            btn.classList.add('text-gray-500');
        }
    });

    if (['player', 'profile', 'splash', 'onboarding', 'auth'].includes(view)) {
        document.getElementById('navbar').classList.add('hidden');
        document.getElementById('bottom-nav').classList.add('hidden');
    } else {
        if(view !== 'details') document.getElementById('navbar').classList.remove('hidden');
        if(window.innerWidth < 768) document.getElementById('bottom-nav').classList.remove('hidden');
    }
}

document.addEventListener("DOMContentLoaded", async () => {
    setTimeout(async () => {
        document.getElementById('splash-screen').classList.add('opacity-0');
        setTimeout(async () => {
            document.getElementById('splash-screen').classList.add('hidden');
            const usersCount = await db.users.count();
            if (usersCount === 0) document.getElementById('onboarding-screen').classList.remove('hidden');
            else {
                const savedUserId = localStorage.getItem('ASB_USER_ID');
                if (savedUserId) await loginUserById(parseInt(savedUserId));
                else document.getElementById('auth-screen').classList.remove('hidden');
            }
        }, 500);
    }, 3000);
});

let onboardStep = 1;
function nextOnboarding() {
    onboardStep++;
    const title = document.getElementById('onboard-title');
    const desc = document.getElementById('onboard-desc');
    
    document.getElementById('dot1').className = "h-2 w-2 bg-gray-600 rounded-full transition-all duration-300";
    document.getElementById('dot2').className = "h-2 w-2 bg-gray-600 rounded-full transition-all duration-300";
    document.getElementById('dot3').className = "h-2 w-2 bg-gray-600 rounded-full transition-all duration-300";

    if (onboardStep === 2) {
        title.innerText = "Download and watch offline";
        desc.innerText = "Always have something to watch.";
        document.getElementById('dot2').className = "h-2 w-8 bg-netflixRed rounded-full shadow-lg";
    } else if (onboardStep === 3) {
        title.innerText = "No pesky contracts";
        desc.innerText = "Join today, cancel anytime.";
        document.getElementById('dot3').className = "h-2 w-8 bg-netflixRed rounded-full shadow-lg";
    } else {
        skipOnboarding();
    }
}

function skipOnboarding() {
    document.getElementById('onboarding-screen').classList.add('hidden');
    document.getElementById('auth-screen').classList.remove('hidden');
}

let isLoginMode = true;
async function handleAuth(e) {
    e.preventDefault();
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;

    if (isLoginMode) {
        const user = await db.users.where('email').equals(email).first();
        if (user && user.password === password) await loginUserById(user.id);
        else alert('Invalid email or password.');
    }
}

async function guestLogin() {
    let email = "guest@asbmovies.com";
    const existing = await db.users.where('email').equals(email).first();
    let userId = existing ? existing.id : await db.users.add({ email, password: 'guest' });
    if(!existing) await db.profiles.add({ userId, name: 'Guest', isKids: false });
    await loginUserById(userId);
}

async function loginUserById(id) {
    localStorage.setItem('ASB_USER_ID', id);
    currentUser = await db.users.get(parseInt(id));
    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('main-app').classList.remove('hidden');
    navigate('profile');
}

function logout() {
    localStorage.removeItem('ASB_USER_ID');
    currentUser = null;
    currentProfile = null;
    hideAllViews();
    document.getElementById('main-app').classList.add('hidden');
    document.getElementById('auth-screen').classList.remove('hidden');
}

// ---- Profiles Logic ----
let editProfileMode = false;
let editingProfileId = null;
let queuedProfilePic = null;

function toggleEditProfilesMode() {
    editProfileMode = !editProfileMode;
    const btn = document.getElementById('manage-profiles-toggle');
    btn.innerText = editProfileMode ? "Done" : "Manage Profiles";
    btn.classList.toggle('bg-white');
    btn.classList.toggle('text-black');
    renderProfilesList();
}

function handleProfilePicQueue(input) {
    if(input.files[0]) {
        queuedProfilePic = input.files[0];
        document.getElementById('profile-modal-pic').src = URL.createObjectURL(queuedProfilePic);
    }
}

async function openProfileModal(id = null) {
    editingProfileId = id;
    queuedProfilePic = null;
    
    document.getElementById('profile-modal').classList.remove('hidden');
    
    if (id) {
        document.getElementById('profile-modal-title').innerText = "Edit Profile";
        document.getElementById('delete-profile-btn').classList.remove('hidden');
        const p = await db.profiles.get(id);
        document.getElementById('profile-name-input').value = p.name;
        document.getElementById('profile-kids-input').checked = p.isKids;
        document.getElementById('profile-modal-pic').src = p.picBlob ? URL.createObjectURL(p.picBlob) : "https://upload.wikimedia.org/wikipedia/commons/0/0b/Netflix-avatar.png";
    } else {
        document.getElementById('profile-modal-title').innerText = "Add Profile";
        document.getElementById('delete-profile-btn').classList.add('hidden');
        document.getElementById('profile-name-input').value = "";
        document.getElementById('profile-kids-input').checked = false;
        document.getElementById('profile-modal-pic').src = "https://upload.wikimedia.org/wikipedia/commons/0/0b/Netflix-avatar.png";
    }
}

function closeProfileModal() {
    document.getElementById('profile-modal').classList.add('hidden');
}

async function saveProfile() {
    const name = document.getElementById('profile-name-input').value;
    const isKids = document.getElementById('profile-kids-input').checked;
    if(!name) return showToast("Name is required");

    if (editingProfileId) {
        const p = await db.profiles.get(editingProfileId);
        p.name = name;
        p.isKids = isKids;
        if(queuedProfilePic) p.picBlob = queuedProfilePic;
        await db.profiles.update(editingProfileId, p);
    } else {
        const payload = { userId: currentUser.id, name, isKids };
        if(queuedProfilePic) payload.picBlob = queuedProfilePic;
        await db.profiles.add(payload);
    }
    closeProfileModal();
    renderProfilesList();
}

async function deleteEditingProfile() {
    if(confirm("Are you sure?")) {
        await db.profiles.delete(editingProfileId);
        closeProfileModal();
        renderProfilesList();
    }
}

async function renderProfilesList() {
    if (!currentUser) return;
    const profiles = await db.profiles.where('userId').equals(currentUser.id).toArray();
    const container = document.getElementById('profiles-container');
    container.innerHTML = '';
    
    profiles.forEach((p) => {
        let pic = p.picBlob ? URL.createObjectURL(p.picBlob) : "https://upload.wikimedia.org/wikipedia/commons/0/0b/Netflix-avatar.png";
        
        let overlay = '';
        if (editProfileMode) {
            overlay = `
                <div class="absolute inset-0 bg-black/60 flex items-center justify-center">
                    <i class="fa-solid fa-pen text-3xl text-white"></i>
                </div>
            `;
        }

        container.innerHTML += `
            <div class="flex flex-col items-center gap-2 cursor-pointer profile-card group relative" onclick="${editProfileMode ? `openProfileModal(${p.id})` : `selectProfile(${p.id})`}">
                <div class="w-24 h-24 sm:w-32 sm:h-32 rounded-md bg-cover bg-center border-4 border-transparent ${editProfileMode? '' : 'group-hover:border-white'} transition-all shadow-xl flex items-center justify-center relative overflow-hidden">
                    <img src="${pic}" class="w-full h-full object-cover">
                    ${p.isKids ? '<span class="absolute bottom-1 right-1 bg-white text-black text-[10px] font-bold px-1 rounded">KIDS</span>' : ''}
                    ${overlay}
                </div>
                <span class="text-gray-400 group-hover:text-white font-medium text-sm sm:text-lg transition">${p.name}</span>
            </div>
        `;
    });
    
    if(profiles.length < 10) {
        container.innerHTML += `
            <div class="flex flex-col items-center gap-2 cursor-pointer profile-card group" onclick="openProfileModal()">
                <div class="w-24 h-24 sm:w-32 sm:h-32 rounded-md border-4 border-transparent group-hover:bg-white group-hover:text-black transition-all flex items-center justify-center bg-gray-800">
                    <i class="fa-solid fa-plus text-4xl sm:text-6xl text-gray-500 group-hover:text-black transition"></i>
                </div>
                <span class="text-gray-400 group-hover:text-white font-medium text-sm sm:text-lg transition">Add Profile</span>
            </div>
        `;
    }
}

async function selectProfile(id) {
    if(editProfileMode) return;
    currentProfile = await db.profiles.get(id);
    document.getElementById('nav-profile-pic').src = currentProfile.picBlob ? URL.createObjectURL(currentProfile.picBlob) : "https://upload.wikimedia.org/wikipedia/commons/0/0b/Netflix-avatar.png";
    document.getElementById('bottom-nav').classList.remove('hidden');
    document.getElementById('navbar').classList.remove('hidden');
    navigate('home');
}

// ----- Main Rendering -----
function buildMovieCard(movie) {
    let posterSrc = movie.posterBlob ? URL.createObjectURL(movie.posterBlob) : movie.poster;
    return `
        <div class="relative w-32 sm:w-48 aspect-[2/3] shrink-0 rounded-md overflow-hidden cursor-pointer movie-card shadow-lg bg-gray-900 group" onclick="navigate('details', ${movie.id})">
            <img src="${posterSrc}" alt="${movie.title}" class="w-full h-full object-cover group-hover:opacity-80 transition" loading="lazy" onerror="this.src='https://via.placeholder.com/200x300.png'">
            <div class="absolute bottom-0 w-full p-2 bg-gradient-to-t from-black to-transparent opacity-0 group-hover:opacity-100 transition duration-300">
                <p class="text-white text-xs sm:text-sm font-bold truncate">${movie.title}</p>
            </div>
            ${movie.isNew ? '<span class="absolute top-2 right-2 bg-red-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow">NEW</span>' : ''}
        </div>
    `;
}

function buildCategoryRow(title, movies) {
    if (movies.length === 0) return '';
    const id = `row-${title.replace(/\s+/g, '-')}`;
    let html = `
        <div class="mb-8 relative pr-4">
            <h3 class="text-xl sm:text-2xl font-bold mb-4 font-sans tracking-wide px-4 sm:px-0 text-white dropshadow-md">${title}</h3>
            <div class="group relative">
                <div class="flex gap-2 sm:gap-4 overflow-x-auto scroll-container no-scrollbar px-4 sm:px-0" id="${id}">
    `;
    movies.forEach(m => html += buildMovieCard(m));
    html += `</div></div></div>`;
    return html;
}

async function renderHome() {
    const movies = await db.movies.toArray();
    
    document.getElementById('app-content').addEventListener('scroll', (e) => {
        const nav = document.getElementById('navbar');
        if (e.target.scrollTop > 50) {
            nav.classList.add('bg-black');
            nav.classList.remove('bg-gradient-to-b', 'from-black/90', 'to-transparent');
        } else {
            nav.classList.remove('bg-black');
            nav.classList.add('bg-gradient-to-b', 'from-black/90', 'to-transparent');
        }
    });

    const heroMovie = movies.find(m => m.isTrending) || movies[0];
    if (heroMovie) {
        let heroPoster = heroMovie.posterBlob ? URL.createObjectURL(heroMovie.posterBlob) : heroMovie.poster;
        document.getElementById('hero-banner').innerHTML = `
            <div class="absolute inset-0 bg-cover bg-center transition-transform duration-1000 scale-105" style="background-image: url('${heroPoster}');"></div>
            <div class="absolute inset-0 bg-gradient-to-t from-netflixDark via-netflixDark/20 to-black/60"></div>
            <div class="absolute bottom-[20%] left-4 sm:left-12 w-full max-w-2xl px-2 z-10 fade-in">
                <h2 class="text-4xl md:text-7xl font-bold mb-4 drop-shadow-xl font-serif text-white uppercase tracking-tight" style="text-shadow: 2px 2px 4px rgba(0,0,0,0.8);">${heroMovie.title}</h2>
                <div class="flex items-center gap-3 mb-4 font-bold text-gray-300 drop-shadow-md text-sm sm:text-base">
                    <span>${heroMovie.year}</span>
                    <span>${heroMovie.genre}</span>
                </div>
                <div class="flex gap-4">
                    <button onclick="navigate('player', ${heroMovie.id})" class="bg-white text-black px-6 sm:px-8 py-2 sm:py-3 rounded hover:bg-white/80 transition font-bold shadow flex items-center gap-2"><i class="fa-solid fa-play"></i> Play</button>
                    <button onclick="navigate('details', ${heroMovie.id})" class="bg-[#333]/70 text-white px-6 sm:px-8 py-2 sm:py-3 rounded hover:bg-[#333] transition font-bold flex items-center gap-2"><i class="fa-solid fa-circle-info"></i> More Info</button>
                </div>
            </div>
        `;
    }

    const rowsContainer = document.getElementById('category-rows');
    rowsContainer.innerHTML = buildCategoryRow('Trending Now', movies.filter(m => m.isTrending)) +
                            buildCategoryRow('Top 10 in Sri Lanka', movies.filter(m => m.isTop10)) +
                            buildCategoryRow('New Releases', movies.filter(m => m.isNew)) +
                            buildCategoryRow('Sri Lankan Cinema', movies.filter(m => m.category === 'Sri Lankan Movies'));
}

async function setupDetails(id) {
    const movie = await db.movies.get(id);
    if (!movie) return;
    currentMovie = movie;

    document.getElementById('navbar').classList.add('bg-black');
    document.getElementById('detail-backdrop').style.backgroundImage = `url('${movie.posterBlob ? URL.createObjectURL(movie.posterBlob) : movie.poster}')`;
    document.getElementById('detail-title').innerText = movie.title;
    document.getElementById('detail-year').innerText = movie.year || '2024';
    document.getElementById('detail-rating').innerText = movie.rating ? movie.rating + '/10' : 'PG-13';
    document.getElementById('detail-desc').innerText = movie.description || '';
    document.getElementById('detail-genre').innerText = movie.genre || '';

    const inList = await db.watchlist.where('[userId+movieId]').equals([currentUser.id, movie.id]).first();
    const icon = document.getElementById('detail-list-icon');
    if (inList) {
        icon.innerHTML = '<i class="fa-solid fa-check text-xl"></i>';
        icon.classList.add('border-white', 'text-white');
    } else {
        icon.innerHTML = '<i class="fa-solid fa-plus text-xl"></i>';
        icon.classList.remove('border-white', 'text-white');
    }
}

function playVideo() { if(currentMovie) navigate('player', currentMovie.id); }

async function downloadMovie() {
    if(!currentMovie) return;
    showToast(`Downloading ${currentMovie.title}...`);
    let downloads = JSON.parse(localStorage.getItem('ASB_Downloads') || '[]');
    if(!downloads.find(d => d.id === currentMovie.id)) {
        downloads.push({id: currentMovie.id, title: currentMovie.title, poster: currentMovie.poster});
        localStorage.setItem('ASB_Downloads', JSON.stringify(downloads));
    }
}

async function toggleMyList() {
    if(!currentMovie || !currentUser) return;
    const existing = await db.watchlist.where('[userId+movieId]').equals([currentUser.id, currentMovie.id]).first();
    const icon = document.getElementById('detail-list-icon');
    
    if (existing) {
        await db.watchlist.delete(existing.id);
        icon.innerHTML = '<i class="fa-solid fa-plus text-xl"></i>';
        icon.classList.remove('border-white', 'text-white');
    } else {
        await db.watchlist.add({userId: currentUser.id, movieId: currentMovie.id});
        icon.innerHTML = '<i class="fa-solid fa-check text-xl"></i>';
        icon.classList.add('border-white', 'text-white');
    }
}

function simulateShare() {
    if (navigator.share) {
        navigator.share({ title: currentMovie.title, text: `Watch ${currentMovie.title} on ASB Movies!`, url: window.location.href });
    } else showToast("Link copied to clipboard!");
}

async function setupPlayer(id) {
    const movie = await db.movies.get(id);
    if (!movie) return;
    
    const video = document.getElementById('hls-video');
    video.poster = movie.posterBlob ? URL.createObjectURL(movie.posterBlob) : movie.poster;

    // Subtitles logic
    const track = document.getElementById('video-subs');
    if (movie.subtitleBlob) {
        track.src = URL.createObjectURL(movie.subtitleBlob);
    } else track.src = '';
    
    if(hls) {
        hls.destroy();
        hls = null;
    }

    let videoUrl = movie.videoBlob ? URL.createObjectURL(movie.videoBlob) : movie.video;

    if (movie.videoBlob) {
        video.src = videoUrl;
        video.load();
        setTimeout(() => video.play().catch(e => console.error("Playback blocked:", e)), 300);
    } else if (movie.video) {
        if (Hls.isSupported() && videoUrl.includes('.m3u8')) {
            hls = new Hls();
            hls.loadSource(videoUrl);
            hls.attachMedia(video);
            hls.on(Hls.Events.MANIFEST_PARSED, () => video.play().catch(e => console.log(e)));
        } else {
            video.src = videoUrl;
            video.load();
            setTimeout(() => video.play().catch(e => console.error("Playback blocked:", e)), 300);
        }
    } else {
        showToast("No video file found in this movie!");
    }
}

function closePlayer() {
    document.getElementById('hls-video').pause();
    if(hls) hls.destroy();
    navigate('home');
}

function startVoiceSearch() { showToast("Voice search activated!"); }

async function handleSearch() {
    const query = document.getElementById('search-input').value.toLowerCase();
    const container = document.getElementById('search-results');
    const emptyState = document.getElementById('search-empty');
    if (query.length === 0) {
        container.innerHTML = '';
        emptyState.classList.remove('hidden'); return;
    }
    const movies = await db.movies.toArray();
    const results = movies.filter(m => m.title.toLowerCase().includes(query) || m.genre.toLowerCase().includes(query));
    container.innerHTML = '';
    if (results.length > 0) {
        emptyState.classList.add('hidden');
        results.forEach(m => container.innerHTML += buildMovieCard(m));
    } else emptyState.classList.remove('hidden');
}

async function filterBrowse() {
    const genre = document.getElementById('genre-select').value;
    const movies = await db.movies.toArray();
    const results = genre === 'All' ? movies : movies.filter(m => m.genre === genre || m.category === genre);
    const container = document.getElementById('browse-results');
    container.innerHTML = '';
    if (results.length > 0) results.forEach(m => container.innerHTML += buildMovieCard(m));
}

async function renderMyList() {
    const listItems = currentUser ? await db.watchlist.where('userId').equals(currentUser.id).toArray() : [];
    const container = document.getElementById('mylist-results');
    const emptyState = document.getElementById('mylist-empty');
    container.innerHTML = '';
    if (listItems.length === 0) emptyState.classList.remove('hidden');
    else {
        emptyState.classList.add('hidden');
        for (let item of listItems) {
            const m = await db.movies.get(item.movieId);
            if(m) container.innerHTML += buildMovieCard(m);
        }
    }
}

function renderDownloads() {
    const downloads = JSON.parse(localStorage.getItem('ASB_Downloads') || '[]');
    const container = document.getElementById('downloads-results');
    const emptyState = document.getElementById('downloads-empty');
    container.innerHTML = '';
    if (downloads.length === 0) emptyState.classList.remove('hidden');
    else {
        emptyState.classList.add('hidden');
        downloads.forEach(d => {
            container.innerHTML += `
                <div class="flex items-center justify-between p-4 bg-[#181818] rounded-xl hover:bg-[#333] transition cursor-pointer" onclick="navigate('details', ${d.id})">
                    <div class="flex items-center gap-4">
                        <img src="${d.poster}" class="w-16 h-24 object-cover rounded shadow" onerror="this.src='https://via.placeholder.com/64x96.png'">
                        <div>
                            <h4 class="font-bold text-white mb-1">${d.title}</h4>
                            <p class="text-xs text-green-500"><i class="fa-solid fa-mobile-screen"></i> Downloaded</p>
                        </div>
                    </div>
                </div>`;
        });
    }
}
