export interface RealtimeConnection {
  peerConnection: RTCPeerConnection;
  dataChannel: RTCDataChannel;
  audioElement: HTMLAudioElement;
  close: () => void;
}

export async function createRealtimeConnection(
  clientSecret: string
): Promise<RealtimeConnection> {
  if (!clientSecret) {
    throw new Error("Realtime client secret is missing.");
  }

  const peerConnection = new RTCPeerConnection();

  const audioElement = document.createElement("audio");
  audioElement.autoplay = true;
  audioElement.setAttribute("playsinline", "true");

  document.body.appendChild(audioElement);

  peerConnection.ontrack = (event) => {
    const [stream] = event.streams;

    if (stream) {
      audioElement.srcObject = stream;
    }
  };

  const microphoneStream =
    await navigator.mediaDevices.getUserMedia({
      audio: true,
    });

  for (const track of microphoneStream.getTracks()) {
    peerConnection.addTrack(track, microphoneStream);
  }

  const dataChannel = peerConnection.createDataChannel(
    "oai-events"
  );

  const offer = await peerConnection.createOffer();

  await peerConnection.setLocalDescription(offer);

  const localDescription =
    peerConnection.localDescription;

  if (!localDescription?.sdp) {
    throw new Error(
      "Unable to create WebRTC session description."
    );
  }

  const response = await fetch(
    "https://api.openai.com/v1/realtime/calls",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${clientSecret}`,
        "Content-Type": "application/sdp",
      },
      body: localDescription.sdp,
    }
  );

  if (!response.ok) {
    const errorText = await response.text();

    throw new Error(
      `Realtime connection failed: ${errorText}`
    );
  }

  const answer = await response.text();

  await peerConnection.setRemoteDescription({
    type: "answer",
    sdp: answer,
  });

  const close = () => {
    microphoneStream.getTracks().forEach((track) => {
      track.stop();
    });

    dataChannel.close();
    peerConnection.close();

    audioElement.srcObject = null;
    audioElement.remove();
  };

  return {
    peerConnection,
    dataChannel,
    audioElement,
    close,
  };
}