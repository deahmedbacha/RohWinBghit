import requests
import os

def create_dummy_files():
    # Create tiny dummy image and video to test the endpoint connectivity and logic flow
    with open("dummy_id.jpg", "wb") as f:
        f.write(b"fake_image_content")
    with open("dummy_video.mp4", "wb") as f:
        f.write(b"fake_video_content")

def test_verify_full():
    url = "http://localhost:8001/verify-full"
    files = {
        "cin_recto": ("dummy_id.jpg", open("dummy_id.jpg", "rb"), "image/jpeg"),
        "liveness_video": ("dummy_video.mp4", open("dummy_video.mp4", "rb"), "video/mp4"),
    }
    data = {"role": "passenger"}
    
    try:
        print(f"Testing {url}...")
        response = requests.post(
            url, files=files, data=data,
            headers={"X-Internal-Secret": os.environ.get("AI_INTERNAL_SECRET", "")},
        )
        print(f"Status: {response.status_code}")
        print(f"Response: {response.json()}")
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    create_dummy_files()
    test_verify_full()
    # Cleanup
    if os.path.exists("dummy_id.jpg"): os.remove("dummy_id.jpg")
    if os.path.exists("dummy_video.mp4"): os.remove("dummy_video.mp4")
