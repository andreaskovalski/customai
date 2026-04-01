async function testServer() {
    try {
        const response = await fetch('http://localhost:3000/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ message: 'Привет, Мира!' })
        });
        const data = await response.json();
        console.log('Response:', data);
    } catch (err) {
        console.error('Error:', err);
    }
}

testServer();
