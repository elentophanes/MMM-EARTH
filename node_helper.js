/* Magic Mirror
 * Module: MMM-EARTH
 *
 * By Mykle1 - Tutored by Cowboysdude - Additions by Strawberry
 *
 */

const NodeHelper = require('node_helper');

const TIMEOUT = 20 * 1000;            // give up on a request after 20 seconds
const FIRST_RETRY = 30 * 1000;        // first retry after 30 seconds, then double the wait
const MAX_RETRY = 60 * 60 * 1000;     // up to 1 hour, to stay under 50 requests per day

module.exports = NodeHelper.create({

    start: function() {
        console.log("Starting module: " + this.name);
        this.retries = new Map();     // waiting retries, one per url
        this.empty = new Set();       // urls where NASA has no pictures now
    },

    getEARTH: async function(url, retryDelay = FIRST_RETRY) {
        try {
            const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT) });
            if (!response.ok) {
                throw new Error("HTTP " + response.status);
            }
            const result = await response.json();
            if (!Array.isArray(result) || result.length === 0) {
                if (Array.isArray(result)) {
                    this.empty.add(url);
                    this.sendSocketNotification('EARTH_EMPTY', { url: url });
                }
                throw new Error("no pictures in reply");
            }
            this.empty.delete(url);
            console.log("MMM-EARTH: received " + result.length + " pictures");
            this.sendSocketNotification('EARTH_RESULTS', { url: url, pictures: result });
        } catch (error) {
            if (this.retries.has(url)) {
                return;
            }
            const cause = error.cause ? " (" + (error.cause.code || error.cause.message) + ")" : "";
            console.error("MMM-EARTH: " + error.message + cause + ", retrying in " + retryDelay / 1000 + " s");
            this.retries.set(url, setTimeout(() => {
                this.retries.delete(url);
                this.getEARTH(url, Math.min(retryDelay * 2, MAX_RETRY));
            }, retryDelay));
        }
    },

    socketNotificationReceived: function(notification, payload) {
        if (notification !== 'GET_EARTH') {
            return;
        }
        // While a retry is waiting, let it handle the request
        if (!this.retries.has(payload)) {
            this.getEARTH(payload);
        } else if (this.empty.has(payload)) {
            // The retry can take an hour, so tell a page that was just opened what is going on
            this.sendSocketNotification('EARTH_EMPTY', { url: payload });
        }
    }
});
