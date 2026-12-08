package dockerhealth

import "encoding/json"

type Container struct {
	ID              string `json:"id"`
	Name            string `json:"name"`
	Image           string `json:"image"`
	State           string `json:"state"`
	Condition       string `json:"condition"`
	Status          string `json:"status"`
	Ports           string `json:"ports,omitempty"`
	Networks        string `json:"networks,omitempty"`
	ComposeProject  string `json:"compose_project,omitempty"`
	ComposeService  string `json:"compose_service,omitempty"`
	ExitCode        int    `json:"exit_code,omitempty"`
	Error           string `json:"error,omitempty"`
	Protected       bool   `json:"protected,omitempty"`
	ExpectedRunning bool   `json:"expected_running,omitempty"`
}

type Inspection struct {
	ID     string `json:"Id"`
	Image  string `json:"Image"`
	Config struct {
		Labels map[string]string `json:"Labels"`
	} `json:"Config"`
	HostConfig struct {
		RestartPolicy struct {
			Name string `json:"Name"`
		} `json:"RestartPolicy"`
	} `json:"HostConfig"`
	State struct {
		Health struct {
			Status string `json:"Status"`
		} `json:"Health"`
		Status     string `json:"Status"`
		Running    bool   `json:"Running"`
		Paused     bool   `json:"Paused"`
		Restarting bool   `json:"Restarting"`
		OOMKilled  bool   `json:"OOMKilled"`
		Dead       bool   `json:"Dead"`
		ExitCode   int    `json:"ExitCode"`
		Error      string `json:"Error"`
	} `json:"State"`
	Mounts []struct {
		Name string `json:"Name"`
	} `json:"Mounts"`
	NetworkSettings struct {
		Networks map[string]json.RawMessage `json:"Networks"`
	} `json:"NetworkSettings"`
}
