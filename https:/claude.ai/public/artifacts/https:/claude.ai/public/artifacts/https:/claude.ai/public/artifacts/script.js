/* ===================================
   PROCESSING LAYER - BUSINESS LOGIC
   =================================== */

// ============================================
// LAYER 1: DATA LAYER - API Configuration
// ============================================

const API_CONFIG = {
    key: 'YOUR_API_KEY_HERE', // Get free API key from openweathermap.org
    baseUrl: 'https://api.openweathermap.org/data/2.5',
    endpoints: {
        current: '/weather',
        forecast: '/forecast'
    }
};

// ============================================
// LAYER 2: PROCESSING LAYER - Core Functions
// ============================================

class WeatherService {
    constructor() {
        this.apiKey = API_CONFIG.key;
        this.baseUrl = API_CONFIG.baseUrl;
    }

    // Fetch current weather by city name
    async getCurrentWeather(city) {
        try {
            const url = `${this.baseUrl}${API_CONFIG.endpoints.current}?q=${city}&appid=${this.apiKey}&units=metric`;
            const response = await fetch(url);
            
            if (!response.ok) {
                throw new Error(response.status === 404 ? 'City not found' : 'Failed to fetch weather data');
            }
            
            const data = await response.json();
            return this.transformCurrentWeatherData(data);
        } catch (error) {
            throw error;
        }
    }

    // Fetch current weather by coordinates
    async getCurrentWeatherByCoords(lat, lon) {
        try {
            const url = `${this.baseUrl}${API_CONFIG.endpoints.current}?lat=${lat}&lon=${lon}&appid=${this.apiKey}&units=metric`;
            const response = await fetch(url);
            
            if (!response.ok) {
                throw new Error('Failed to fetch weather data');
            }
            
            const data = await response.json();
            return this.transformCurrentWeatherData(data);
        } catch (error) {
            throw error;
        }
    }

    // Fetch 5-day forecast
    async getForecast(city) {
        try {
            const url = `${this.baseUrl}${API_CONFIG.endpoints.forecast}?q=${city}&appid=${this.apiKey}&units=metric`;
            const response = await fetch(url);
            
            if (!response.ok) {
                throw new Error('Failed to fetch forecast data');
            }
            
            const data = await response.json();
            return this.transformForecastData(data);
        } catch (error) {
            throw error;
        }
    }

    // Transform current weather data
    transformCurrentWeatherData(data) {
        return {
            city: data.name,
            country: data.sys.country,
            temperature: Math.round(data.main.temp),
            feelsLike: Math.round(data.main.feels_like),
            description: data.weather[0].description,
            icon: data.weather[0].icon,
            humidity: data.main.humidity,
            windSpeed: Math.round(data.wind.speed * 3.6), // Convert m/s to km/h
            pressure: data.main.pressure,
            visibility: Math.round(data.visibility / 1000), // Convert m to km
            weatherCode: data.weather[0].id
        };
    }

    // Transform forecast data (get one forecast per day at noon)
    transformForecastData(data) {
        const dailyForecasts = [];
        const processedDates = new Set();

        data.list.forEach(item => {
            const date = new Date(item.dt * 1000);
            const dateString = date.toDateString();
            
            // Get forecast for 12:00 PM or first entry of each day
            if (!processedDates.has(dateString) && dailyForecasts.length < 5) {
                processedDates.add(dateString);
                dailyForecasts.push({
                    date: this.formatDate(date),
                    temperature: Math.round(item.main.temp),
                    description: item.weather[0].description,
                    icon: item.weather[0].icon,
                    weatherCode: item.weather[0].id
                });
            }
        });

        return dailyForecasts;
    }

    // Format date for display
    formatDate(date) {
        const options = { weekday: 'short', month: 'short', day: 'numeric' };
        return date.toLocaleDateString('en-US', options);
    }

    // Get weather emoji based on weather code
    getWeatherEmoji(code) {
        if (code >= 200 && code < 300) return '⛈️'; // Thunderstorm
        if (code >= 300 && code < 400) return '🌦️'; // Drizzle
        if (code >= 500 && code < 600) return '🌧️'; // Rain
        if (code >= 600 && code < 700) return '❄️'; // Snow
        if (code >= 700 && code < 800) return '🌫️'; // Atmosphere
        if (code === 800) return '☀️'; // Clear
        if (code > 800) return '☁️'; // Clouds
        return '🌤️'; // Default
    }
}

// ============================================
// LAYER 3: PRESENTATION LAYER - UI Controller
// ============================================

class WeatherUI {
    constructor() {
        this.weatherService = new WeatherService();
        this.initializeElements();
        this.attachEventListeners();
    }

    // Initialize DOM elements
    initializeElements() {
        this.cityInput = document.getElementById('cityInput');
        this.searchBtn = document.getElementById('searchBtn');
        this.locationBtn = document.getElementById('locationBtn');
        this.loadingIndicator = document.getElementById('loadingIndicator');
        this.errorDisplay = document.getElementById('errorDisplay');
        this.errorMessage = document.getElementById('errorMessage');
        this.weatherContent = document.getElementById('weatherContent');
        
        // Current weather elements
        this.cityName = document.getElementById('cityName');
        this.currentDate = document.getElementById('currentDate');
        this.temperature = document.getElementById('temperature');
        this.weatherEmoji = document.getElementById('weatherEmoji');
        this.weatherDesc = document.getElementById('weatherDesc');
        this.feelsLike = document.getElementById('feelsLike');
        this.humidity = document.getElementById('humidity');
        this.windSpeed = document.getElementById('windSpeed');
        this.pressure = document.getElementById('pressure');
        this.visibility = document.getElementById('visibility');
        
        // Forecast container
        this.forecastContainer = document.getElementById('forecastContainer');
    }

    // Attach event listeners
    attachEventListeners() {
        this.searchBtn.addEventListener('click', () => this.handleSearch());
        this.cityInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleSearch();
        });
        this.locationBtn.addEventListener('click', () => this.handleLocationSearch());
    }

    // Handle search button click
    async handleSearch() {
        const city = this.cityInput.value.trim();
        
        if (!city) {
            this.showError('Please enter a city name');
            return;
        }
        
        await this.fetchWeatherData(city);
    }

    // Handle location button click
    async handleLocationSearch() {
        if (!navigator.geolocation) {
            this.showError('Geolocation is not supported by your browser');
            return;
        }

        this.showLoading();
        
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const { latitude, longitude } = position.coords;
                await this.fetchWeatherByCoords(latitude, longitude);
            },
            (error) => {
                this.hideLoading();
                this.showError('Unable to retrieve your location. Please enter a city manually.');
            }
        );
    }

    // Fetch weather data by city name
    async fetchWeatherData(city) {
        this.showLoading();
        this.hideError();
        
        try {
            // Fetch both current weather and forecast
            const [currentWeather, forecast] = await Promise.all([
                this.weatherService.getCurrentWeather(city),
                this.weatherService.getForecast(city)
            ]);
            
            this.displayWeather(currentWeather, forecast);
            this.hideLoading();
            this.showWeatherContent();
        } catch (error) {
            this.hideLoading();
            this.showError(error.message || 'Failed to fetch weather data. Please try again.');
        }
    }

    // Fetch weather data by coordinates
    async fetchWeatherByCoords(lat, lon) {
        try {
            const currentWeather = await this.weatherService.getCurrentWeatherByCoords(lat, lon);
            const forecast = await this.weatherService.getForecast(currentWeather.city);
            
            this.displayWeather(currentWeather, forecast);
            this.hideLoading();
            this.showWeatherContent();
        } catch (error) {
            this.hideLoading();
            this.showError(error.message || 'Failed to fetch weather data. Please try again.');
        }
    }

    // Display weather data in UI
    displayWeather(current, forecast) {
        // Update current weather
        this.cityName.textContent = `${current.city}, ${current.country}`;
        this.currentDate.textContent = new Date().toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        this.temperature.textContent = current.temperature;
        this.weatherEmoji.textContent = this.weatherService.getWeatherEmoji(current.weatherCode);
        this.weatherDesc.textContent = current.description;
        this.feelsLike.textContent = `Feels like: ${current.feelsLike}°C`;
        this.humidity.textContent = `${current.humidity}%`;
        this.windSpeed.textContent = `${current.windSpeed} km/h`;
        this.pressure.textContent = `${current.pressure} hPa`;
        this.visibility.textContent = `${current.visibility} km`;
        
        // Update forecast
        this.displayForecast(forecast);
    }

    // Display forecast data
    displayForecast(forecast) {
        this.forecastContainer.innerHTML = '';
        
        forecast.forEach(day => {
            const forecastCard = document.createElement('div');
            forecastCard.className = 'forecast-card';
            forecastCard.innerHTML = `
                <div class="forecast-date">${day.date}</div>
                <div class="forecast-icon">${this.weatherService.getWeatherEmoji(day.weatherCode)}</div>
                <div class="forecast-temp">${day.temperature}°C</div>
                <div class="forecast-desc">${day.description}</div>
            `;
            this.forecastContainer.appendChild(forecastCard);
        });
    }

    // Show loading indicator
    showLoading() {
        this.loadingIndicator.classList.remove('hidden');
        this.searchBtn.disabled = true;
    }

    // Hide loading indicator
    hideLoading() {
        this.loadingIndicator.classList.add('hidden');
        this.searchBtn.disabled = false;
    }

    // Show error message
    showError(message) {
        this.errorMessage.textContent = message;
        this.errorDisplay.classList.remove('hidden');
        this.weatherContent.classList.add('hidden');
    }

    // Hide error message
    hideError() {
        this.errorDisplay.classList.add('hidden');
    }

    // Show weather content
    showWeatherContent() {
        this.weatherContent.classList.remove('hidden');
    }
}

// ============================================
// APPLICATION INITIALIZATION
// ============================================

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    const weatherApp = new WeatherUI();
    
    // Load default city weather (optional)
    // weatherApp.fetchWeatherData('London');
    
    console.log('Weather Dashboard initialized successfully!');
    