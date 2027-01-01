/* Magic Mirror
 * Module: MMM-EARTH
 *
 * By Mykle1 - Tutored by Cowboysdude - Additions by Strawberry
 * 
 */

Module.register("MMM-EARTH", {

    // Module config defaults.
    defaults: {
        mode: "Natural", // Natural, Enhanced, Lunar, naturalThumb, enhancedThumb
        updateInterval: 30 * 60 * 1000, // 30 minutes - Do not lower this value!
        animationSpeed: 3000,
        initialLoadDelay: 1250,
        retryDelay: 2500,
        useHeader: false,
        header: "********Please set header txt in config.js***** see README",
        MaxWidth: "50%", // Should be the same as MaxHeight
        MaxHeight: "50%", // Should be the same as MaxWidth
        rotateInterval: 10 * 1000,
        roundCrop: false, // true = cut off the black background around the Earth

        MonthsArray: {
            "Jan": "01",
            "Feb": "02",
            "Mar": "03",
            "Apr": "04",
            "May": "05",
            "Jun": "06",
            "Jul": "07",
            "Aug": "08",
            "Sep": "09",
            "Oct": "10",
            "Nov": "11",
            "Dec": "12"
        }

    },

    // Define required scripts.
    getScripts: function() {
        return ["moment.js"];
    },
    
    getStyles: function() {
        return ["MMM-EARTH.css"];
    },

    start: function() {
        Log.info("Starting module: " + this.name);

        // Set locale.
        this.url = this.getUrl();
        this.earth = {};
        this.empty = false; // true = NASA has no pictures now
        this.activeItem = 0;
        this.rotateInterval = null;
        this.scheduleUpdate();
    },

    getDom: function() {


        // console.log(earthImg+".jpg");  // for checking in dev console
        const wrapper = document.createElement("div");
        wrapper.className = "wrapper";

        if (!this.loaded && this.empty) {
            const day = this.config.mode == "Lunar" ? " of 5 July 2016" : "";
            wrapper.innerHTML = "NASA has no pictures" + day + " at the moment";
            wrapper.className = "bright light small";
            return wrapper;
        }
        if (!this.loaded) {
            wrapper.innerHTML = "Hello, Mother Earth...<img src='modules/MMM-EARTH/loading/loading.gif' width='22' height='22'>";
            wrapper.className = "bright light small";
            return wrapper;
        }
        if (this.config.useHeader === true) {
            const header = document.createElement("header");
            header.className = "xsmall bright";
            header.innerHTML = this.config.header;
            wrapper.appendChild(header);
        }

        const earthPhoto = document.createElement("div");
        const earthKeys = Object.keys(this.earth);
        if (earthKeys.length > 0) {
            if (this.activeItem >= earthKeys.length) {
                this.activeItem = 0;
            }
            const earth = this.earth[earthKeys[this.activeItem]];

            const earthImg = earth.image;

            const slicer = earth.date.slice(0, 10);
            const parts = slicer.split("-");
            //      var daily = parts[2]+"/"+this.config.MonthsArray[parts[1]]+"/"+parts[0]; // NASA changed data/date format
            const daily = parts[0] + "/" + parts[1] + "/" + parts[2]; // NASA changed data/date format AGAIN!

                earthPhoto.classList.add("photo");
            if (this.config.mode == "Natural") {
                earthPhoto.innerHTML = '<img src="https://epic.gsfc.nasa.gov/archive/natural/' + daily + '/jpg/' + earthImg + '.jpg"  width="' + this.config.MaxWidth + '" height="' + this.config.MaxHeight + '">';
            } else if (this.config.mode == "Enhanced") {
                earthPhoto.innerHTML = '<img src="https://epic.gsfc.nasa.gov/archive/enhanced/' + daily + '/jpg/' + earthImg + '.jpg"  width="' + this.config.MaxWidth + '" height="' + this.config.MaxHeight + '">';
            } else if (this.config.mode == "Lunar") {
                earthPhoto.innerHTML = '<img src="https://epic.gsfc.nasa.gov/archive/natural/2016/07/05/jpg/' + earthImg + '.jpg"  width="' + this.config.MaxWidth + '" height="' + this.config.MaxHeight + '">';
            } else if (this.config.mode == "naturalThumb") {
                earthPhoto.innerHTML = '<img src="https://epic.gsfc.nasa.gov/archive/natural/' + daily + '/thumbs/' + earthImg + '.jpg"  width="' + this.config.MaxWidth + '" height="' + this.config.MaxHeight + '">';
            } else if (this.config.mode == "enhancedThumb") {
                earthPhoto.innerHTML = '<img src="https://epic.gsfc.nasa.gov/archive/enhanced/' + daily + '/thumbs/' + earthImg + '.jpg"  width="' + this.config.MaxWidth + '" height="' + this.config.MaxHeight + '">';
            }

            const crop = this.getCrop(earth);
            const img = earthPhoto.querySelector("img");
            if (crop && img) {
                img.style.clipPath = crop;
            }

        }
        wrapper.appendChild(earthPhoto);
        return wrapper;
    },

    // The satellite's distance changes by about 15%, and with it the size of the Earth in the photo.
    // So the crop follows the distance, plus 1 pixel so that nothing of the Earth is lost.
    getCrop: function(earth) {
        const position = earth.dscovr_j2000_position; // in km, seen from the Earth
        if (!this.config.roundCrop || this.config.mode == "Lunar" || !position) { // Lunar: a circle would cut the moon
            return null;
        }
        const distance = Math.hypot(position.x, position.y, position.z);
        // Measured in photos: the Earth's radius, in % of the photo's width, times the distance
        const size = this.config.mode.startsWith("enhanced") || this.config.mode == "Enhanced" ? 57100000 : 58950000;
        const radius = size / distance;
        if (this.isMoonVisible(position, earth.lunar_j2000_position, radius, size)) { // The circle would cut the moon
            return null;
        }
        return radius > 0 && radius < 50 ? "circle(calc(" + radius.toFixed(2) + "% + 1px))" : null;
    },

    // Now and then the moon passes in front of the Earth or behind it, for a few hours.
    // Both positions are in km, seen from the Earth. Sizes are in % of the photo's width.
    isMoonVisible: function(satellite, moon, earthRadius, size) {
        if (!moon) {
            return false;
        }
        const earthView = [-satellite.x, -satellite.y, -satellite.z]; // from the satellite to the Earth
        const moonView = [moon.x - satellite.x, moon.y - satellite.y, moon.z - satellite.z];
        const earthDistance = Math.hypot(...earthView);
        const moonDistance = Math.hypot(...moonView);
        const cosine = earthView.reduce((sum, value, i) => sum + value * moonView[i], 0) / (earthDistance * moonDistance);
        const scale = size / 6378; // % per radian: the Earth's radius is 6378 km
        const offset = Math.acos(Math.min(1, cosine)) * scale; // from the middle of the Earth to the middle of the moon
        const moonRadius = 1737 / moonDistance * scale;
        const hidden = moonDistance > earthDistance && offset + moonRadius < earthRadius; // completely behind the Earth
        return offset - moonRadius < 50 && !hidden;
    },

    /////  Add this function to the modules you want to control with voice //////

    notificationReceived: function(notification, payload) {
        if (notification === 'HIDE_EARTH') {
            this.hide();
        } else if (notification === 'SHOW_EARTH') {
            this.show(1000);
        }

    },


    getUrl: function() {
        var url = null;
        const mode = this.config.mode;


        if (mode == "Natural") {
            url = "https://epic.gsfc.nasa.gov/api/natural";
        } else if (mode == "Enhanced") {
            url = "https://epic.gsfc.nasa.gov/api/enhanced";
        } else if (mode == "Lunar") {
            url = "https://epic.gsfc.nasa.gov/api/natural/date/2016-07-05";
        } else if (mode == "naturalThumb") {
            url = "https://epic.gsfc.nasa.gov/api/natural";
        } else if (mode == "enhancedThumb") {
            url = "https://epic.gsfc.nasa.gov/api/enhanced";
        } else {
            Log.error(this.name + ": unknown mode \"" + mode + "\", using Natural");
            this.config.mode = "Natural";
            url = "https://epic.gsfc.nasa.gov/api/natural";
        }

        return url;
    },

    processEARTH: function(data) {
        // Skip pictures without a name or date, because their address can't be built
        const pictures = data.filter(picture => picture && picture.image && picture.date);
        if (pictures.length === 0) {
            Log.error(this.name + ": no usable pictures received");
            return;
        }
        this.earth = pictures;
        //    console.log(this.earth); // for checking in dev console
        this.loaded = true;
    },

    scheduleCarousel: function() {
        console.log("Showing Mother Earth for today");
        this.rotateInterval = setInterval(() => {
            this.activeItem++;
            this.updateDom(this.config.animationSpeed);
        }, this.config.rotateInterval);
    },

    scheduleUpdate: function() {
        setInterval(() => {
            this.getEARTH();
        }, this.config.updateInterval);
        this.getEARTH(this.config.initialLoadDelay);
    },


    getEARTH: function() {
        this.sendSocketNotification('GET_EARTH', this.url);
    },


    socketNotificationReceived: function(notification, payload) {
        // Every copy of the module gets every reply, so only use the one for our own url
        if (payload.url !== this.url) {
            return;
        }
        if (notification === "EARTH_EMPTY" && !this.loaded && !this.empty) {
            this.empty = true;
            this.updateDom(this.config.animationSpeed);
        }
        if (notification !== "EARTH_RESULTS") {
            return;
        }
        this.processEARTH(payload.pictures);

        if (this.loaded && this.rotateInterval == null) {
            this.scheduleCarousel();
        }
        this.updateDom(this.config.animationSpeed);
    },

});
