安装 agent-browser 并成功运行的完整指令：                                       
                                               
  1. 安装 agent-browser                                                                       
   
                                                                
                                                                  
  2. 安装 Playwright 浏览器

  sudo npx playwright install chromium

  sudo npx playwright install-deps


  3. 安装系统依赖

  sudo apt-get update

  sudo apt-get install -y libglib2.0-0t64 libnspr4 libnss3 

  sudo apt-get install -y libatk1.0-0t64 libdbus-1-3 libatspi2.0-0t64 libx11-6 libxcomposite1 libxdamage1 libxext6 libxfixes3 libxrandr2 libgbm1 libxcb1 libxkbcommon0 libasound2t64 libatk-bridge2.0-0t64 libcups2t64 libpango-1.0-0 libcairo2

sudo apt-get install -y fonts-wqy-microhei fonts-wqy-zenhei

  4. 运行 agent-browser

  agent-browser open https://www.baidu.com
  agent-browser screenshot body baidu.png
  agent-browser close

  