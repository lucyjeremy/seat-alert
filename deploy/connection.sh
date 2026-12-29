# 서버에 접속하는 방법. deploy.sh와 logs.sh가 같이 쓴다.
SERVER=azureuser@seat-alert-7k3m.eastasia.cloudapp.azure.com
# 핫스팟은 조용한 연결을 끊는다. 15초마다 신호를 보내서 살려둔다.
SSH_OPTIONS=(-i ~/.ssh/seat-alert -o ServerAliveInterval=15 -o ConnectTimeout=15)
