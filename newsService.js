const RSSParser = require('rss-parser');

class NewsService {
  constructor() {
    this.parser = new RSSParser();
    this.rssFeeds = {
      'ESPN': 'https://www.espn.com/espn/rss/news',
      'BBC Sport': 'https://feeds.bbci.co.uk/sport/rss.xml',
      'Sky Sports': 'https://www.skysports.com/rss/12040',
    };
    this.cache = {};
    this.cacheTTL = 5 * 60 * 1000; // 5 minute cache
  }

  async getTopHeadlines(keywords = [], limit = 5) {
    const cacheKey = `news_${keywords.join('_')}_${limit}`;
    const cached = this.cache[cacheKey];
    if (cached && Date.now() - cached.time < this.cacheTTL) {
      return cached.data;
    }

    const articles = [];

    for (const [source, feedUrl] of Object.entries(this.rssFeeds)) {
      try {
        const feed = await this.parser.parseURL(feedUrl);
        if (feed.items) {
          feed.items.slice(0, 10).forEach((item) => {
            let shouldInclude = keywords.length === 0;
            if (!shouldInclude) {
              const title = (item.title || '').toLowerCase();
              const content = (item.contentSnippet || item.content || '').toLowerCase();
              shouldInclude = keywords.some(
                (kw) => title.includes(kw.toLowerCase()) || content.includes(kw.toLowerCase())
              );
            }
            if (shouldInclude) {
              articles.push({
                title: item.title || 'No title',
                url: item.link || '',
                source,
                date: item.pubDate || '',
              });
            }
          });
        }
      } catch (error) {
        console.error(`Error fetching from ${source}:`, error.message);
      }
    }

    const result = articles.slice(0, limit);
    this.cache[cacheKey] = { data: result, time: Date.now() };
    return result;
  }
}

module.exports = { NewsService };
