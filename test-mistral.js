async function testMistral() {
    try {
        const response = await fetch('https://api.mistral.ai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${process.env.MISTRAL_API_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model: 'mistral-large-latest',
                messages: [{ role: 'user', content: 'Hello' }]
            })
        });
        const data = await response.json();
        console.log(data);
    } catch (err) {
        console.error(err);
    }
}

testMistral();
